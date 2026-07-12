import { GoogleGenAI } from "@google/genai";
import { SYSTEM_PROMPT, buildUserPrompt } from "@/lib/ai/prompt";
import { AiResponseEnvelopeSchema, type CrmRecord } from "@/lib/ai/schema";
import type { RawRow, SkippedRecord, ImportResult } from "@/lib/types";

// ---------------------------------------------------------------------------
// Batch size / concurrency design rationale:
//
// BATCH_SIZE = 25 rows:
//   At ~200 tokens per raw row + system prompt (~2000 tokens) + response
//   (~150 tokens/record * 25 = ~3750 tokens), each batch is ~8000 tokens total.
//   Gemini 2.5 Flash supports 1M context, so this is conservative — but smaller
//   batches give us more retryable units (one bad batch loses fewer rows).
//
// CONCURRENCY = 8 batches in flight:
//   The free tier allows ~10-15 requests/minute. For a ≤200-row CSV (≤8 batches),
//   firing all batches simultaneously completes within a single ~30-45s window —
//   collapsing what was 2-3 sequential rounds into one round, roughly halving
//   total wall-clock time. This stays under the rate limit because all 8 batches
//   resolve within the same minute. Unlimited concurrency on larger inputs would
//   429 on every request.
//
// Retry logic vs. DB-write retry:
//   A typical DB-write retry retries on transient connection errors (deadlock,
//   timeout). Here we retry on:
//     - 429 Too Many Requests (rate limit) — add jitter to avoid thundering herd
//     - 5xx server errors — model API instability
//     - Network timeout
//   We do NOT retry on 4xx (bad request) — those indicate a prompt/payload error
//   that won't be fixed by retrying.
// ---------------------------------------------------------------------------

const BATCH_SIZE = 25;
const MAX_CONCURRENCY = 8;
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

/** Errors worth retrying (rate limit, server error, network timeout) */
function isRetryable(error: unknown): boolean {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes("429") ||
      msg.includes("500") ||
      msg.includes("503") ||
      msg.includes("timeout") ||
      msg.includes("rate limit") ||
      msg.includes("resource_exhausted")
    );
  }
  return false;
}

/** Exponential backoff with jitter: delay = BASE * 2^attempt + random(0-500ms) */
async function sleep(attempt: number): Promise<void> {
  const jitter = Math.random() * 500;
  const delay = BASE_DELAY_MS * Math.pow(2, attempt) + jitter;
  await new Promise((resolve) => setTimeout(resolve, delay));
}

/** Lazy-initialized Gemini client (avoids creating it at module parse time) */
let geminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "GEMINI_API_KEY environment variable is not set. " +
          "Create a .env.local file with GEMINI_API_KEY=your_key_here"
      );
    }
    geminiClient = new GoogleGenAI({ apiKey });
  }
  return geminiClient;
}

/**
 * Calls the Gemini API for a single batch of rows, with retry-with-backoff.
 * Returns validated CRM records (some may be null if individual records fail validation).
 */
async function processBatch(
  rows: RawRow[]
): Promise<{ records: (CrmRecord | null)[]; rawError?: string }> {
  const client = getGeminiClient();

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      // Pin to an explicit model version — DO NOT use "-latest" aliases.
      // "gemini-flash-latest" silently resolved to "gemini-3.5-flash" (a preview
      // model with only 20 req/day free-tier quota), causing 429s in production.
      // "gemini-2.5-flash" was then hit by a Google-side 404 outage (July 9-12, 2026)
      // despite an Oct 2026 deprecation date. Using gemini-3.1-flash-lite as the
      // current stable fallback with a generous free-tier quota.
      const response = await client.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: buildUserPrompt(rows),
        config: {
          systemInstruction: SYSTEM_PROMPT,
          temperature: 0.1, // Low temperature = more deterministic, less creative
          responseMimeType: "application/json", // Ask Gemini to return JSON directly
        },
      });

      const rawText = response.text ?? "";

      // Strip markdown fences if the model disobeys the JSON-only instruction
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```\s*$/, "")
        .trim();

      let parsed: unknown;
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        throw new Error(`JSON parse failed on model response: ${cleaned.slice(0, 200)}`);
      }

      // Validate the envelope
      const envelopeResult = AiResponseEnvelopeSchema.safeParse(parsed);
      if (!envelopeResult.success) {
        throw new Error(
          `Response envelope validation failed: ${envelopeResult.error.message}`
        );
      }

      // Validate each record individually — bad records become null (skipped), not crashes
      const records = envelopeResult.data.records.map((rec) => {
        const result = AiResponseEnvelopeSchema.shape.records.element.safeParse(rec);
        if (result.success) return result.data;
        return null; // Will be counted as skipped with reason
      });

      return { records };
    } catch (err) {
      const isLastAttempt = attempt === MAX_RETRIES - 1;
      if (isLastAttempt || !isRetryable(err)) {
        const msg = err instanceof Error ? err.message : String(err);
        return { records: rows.map(() => null), rawError: msg };
      }
      // Retryable error — wait and try again
      console.warn(`Batch attempt ${attempt + 1} failed (retryable): ${(err as Error).message}`);
      await sleep(attempt);
    }
  }

  // Should never reach here due to the loop structure, but TypeScript needs this
  return {
    records: rows.map(() => null),
    rawError: "Max retries exceeded",
  };
}

/**
 * Checks whether a CRM record has at least an email or mobile number.
 * Records with neither are skipped per the business rules.
 */
function hasContactInfo(record: CrmRecord): boolean {
  return !!(
    (record.email && record.email.trim().length > 0) ||
    (record.mobile_without_country_code &&
      record.mobile_without_country_code.trim().length > 0)
  );
}

/**
 * Runs the full import pipeline for an array of raw CSV rows:
 * 1. Chunks into batches of BATCH_SIZE
 * 2. Processes up to MAX_CONCURRENCY batches in parallel
 * 3. Validates each record (zod) + business rule (email/mobile presence)
 * 4. Returns { imported, skipped, totalImported, totalSkipped }
 *
 * @param rows - All raw CSV rows to process (from /api/import/parse)
 * @param maxRows - Optional cap (default 200) to stay within Vercel's 60s
 *   serverless timeout on the free tier. A production version would use a
 *   background job queue instead of blocking the HTTP request.
 */
export async function extractCrmRecords(
  rows: RawRow[],
  maxRows = 200
): Promise<ImportResult> {
  const cappedRows = rows.slice(0, maxRows);
  const imported: CrmRecord[] = [];
  const skipped: SkippedRecord[] = [];

  // Split into chunks
  const batches: RawRow[][] = [];
  for (let i = 0; i < cappedRows.length; i += BATCH_SIZE) {
    batches.push(cappedRows.slice(i, i + BATCH_SIZE));
  }

  // Process with bounded concurrency using a simple semaphore approach
  let batchIndex = 0;

  async function processNextBatch(): Promise<void> {
    while (batchIndex < batches.length) {
      const currentIndex = batchIndex++;
      const batch = batches[currentIndex];
      const batchStart = currentIndex * BATCH_SIZE;

      const { records, rawError } = await processBatch(batch);

      if (rawError) {
        console.error(`[extract] Batch ${currentIndex + 1} failed with error:`, rawError);
      }

      records.forEach((record, i) => {
        const originalRow = batch[i];

        if (rawError && record === null) {
          // Entire batch failed after retries
          skipped.push({ row: originalRow, reason: `batch processing failed: ${rawError}` });
          return;
        }

        if (record === null) {
          // Individual record failed zod validation
          skipped.push({
            row: originalRow,
            reason: "AI output failed schema validation",
          });
          return;
        }

        // Business rule: skip if no email AND no mobile
        if (!hasContactInfo(record)) {
          skipped.push({
            row: originalRow,
            reason: "No email or phone number found in this record",
          });
          return;
        }

        imported.push(record);
      });

      void batchStart; // suppress unused variable lint warning
    }
  }

  // Spin up MAX_CONCURRENCY workers, each pulling from the shared batchIndex counter
  const workers = Array.from({ length: MAX_CONCURRENCY }, () => processNextBatch());
  await Promise.all(workers);

  return {
    imported,
    skipped,
    totalImported: imported.length,
    totalSkipped: skipped.length,
  };
}

// Re-export ImportResult so it can be imported from this module too
export type { ImportResult };
