import { z } from "zod";
import { CRM_STATUS_VALUES, DATA_SOURCE_VALUES } from "@/lib/crm/constants";

// ---------------------------------------------------------------------------
// Why .safeParse() for AI output vs .parse() for request bodies:
//
// .parse()      → throws on failure. Safe for request body validation where we
//                 WANT to reject the whole request if anything is wrong.
//
// .safeParse()  → returns { success, data } or { success: false, error }.
//                 Essential for AI output because the LLM may return 25 records
//                 in a batch and only 2 might be malformed. We want to skip those
//                 2 and still import the other 23 — not throw away the whole batch.
// ---------------------------------------------------------------------------

/**
 * Zod schema for a single CRM record output by the AI.
 *
 * Field decisions:
 * - created_at: string (not Date) — we keep it as a string that JS's new Date()
 *   can parse. Coercing to Date here would lose the ISO string format we need.
 * - crm_status / data_source: enum union with "" fallback, not z.enum() directly,
 *   because the AI is instructed to leave these blank when uncertain. A z.enum()
 *   would fail on "". Instead we validate: if non-empty, it must be a known value.
 * - All fields are optional() because the AI may legitimately not find a value,
 *   and we don't want to fail the whole record if, say, "company" is missing.
 */
export const CrmRecordSchema = z.object({
  created_at: z
    .string()
    .optional()
    .nullable()
    .refine(
      (v) => !v || !isNaN(new Date(v).getTime()),
      { message: "created_at must be parseable by new Date()" }
    ),

  name: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  country_code: z.string().optional().nullable(),
  mobile_without_country_code: z.string().optional().nullable(),
  company: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  lead_owner: z.string().optional().nullable(),

  crm_status: z
    .string()
    .optional()
    .nullable()
    .refine(
      (v) => !v || (CRM_STATUS_VALUES as string[]).includes(v),
      { message: `crm_status must be one of: ${CRM_STATUS_VALUES.join(", ")} or empty` }
    ),

  crm_note: z.string().optional().nullable(),

  data_source: z
    .string()
    .optional()
    .nullable()
    .refine(
      (v) => !v || (DATA_SOURCE_VALUES as string[]).includes(v),
      { message: `data_source must be one of: ${DATA_SOURCE_VALUES.join(", ")} or empty` }
    ),

  possession_time: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
});

export type CrmRecord = z.infer<typeof CrmRecordSchema>;

/**
 * Schema for the AI's full batch response envelope.
 * The AI is instructed to output: { "records": [ ...CrmRecord ] }
 *
 * We wrap the array in an object (rather than returning a bare array) because:
 * 1. JSON parsers handle top-level objects more robustly than bare arrays.
 * 2. It gives us a predictable key to destructure from.
 * 3. It leaves room to add metadata (e.g. "batch_id") later without breaking the schema.
 */
export const AiResponseEnvelopeSchema = z.object({
  records: z.array(CrmRecordSchema),
});

export type AiResponseEnvelope = z.infer<typeof AiResponseEnvelopeSchema>;
