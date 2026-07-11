import { NextRequest } from "next/server";
import { z } from "zod";
import { extractCrmRecords } from "@/lib/ai/extract";
import { apiSuccess, apiError } from "@/lib/api/response";

// Increase the serverless function timeout for large CSVs with many batches.
// Without this, the default 10s Vercel timeout would kill imports with >2-3 batches.
export const maxDuration = 60;

// ---------------------------------------------------------------------------
// Contract:
//   POST /api/import/extract
//   Content-Type: application/json
//   Body: { rows: RawRow[] }  (the rows from /api/import/parse)
//
//   Success response: { success: true, data: { imported, skipped, totalImported, totalSkipped } }
//   Error responses:
//     400 — invalid request body
//     500 — AI processing failure (partial results still returned where possible)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Schema for the extract request body.
//
// WHY z.union([z.string(), z.null()]) and NOT z.string() alone:
// papaparse sets missing columns to `undefined` and extra columns to a
// string[] under __parsed_extra. lib/csv/parse.ts sanitizes these before
// the response is sent, but we widen the schema here as defence-in-depth
// so a single unsanitized value doesn't reject the entire request.
// ---------------------------------------------------------------------------
const ExtractRequestSchema = z.object({
  rows: z
    .array(z.record(z.union([z.string(), z.null(), z.undefined()])))
    .min(1, "rows array must not be empty"),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Request body must be valid JSON.", 400);
  }

  const parsed = ExtractRequestSchema.safeParse(body);
  if (!parsed.success) {
    // Log the full structured zod error to the server — invaluable for debugging
    const flat = parsed.error.flatten();
    console.error("[extract] Zod validation failed:", JSON.stringify(flat, null, 2));

    return apiError(
      "Invalid request body.",
      400,
      // Return flattened errors in the 'details' field so the client toast can show them
      JSON.stringify(flat)
    );
  }

  const { rows } = parsed.data;

  try {
    const result = await extractCrmRecords(rows);
    return apiSuccess(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error during extraction";
    console.error("[extract] Fatal error:", message);
    return apiError(
      "AI extraction failed. Check server logs for details.",
      500,
      message
    );
  }
}
