import type { CrmRecord } from "@/lib/ai/schema";
export type { CrmRecord };

/**
 * A single raw row from a parsed CSV.
 * Keys are whatever column headers the CSV had — completely unknown at compile time.
 */
export type RawRow = Record<string, string | null | undefined>;

/**
 * A record that was skipped during import, with a human-readable reason.
 */
export interface SkippedRecord {
  /** The original raw row from the CSV (so the UI can show what was skipped) */
  row: RawRow;
  /** Human-readable explanation of why this record was skipped */
  reason: string;
}

/**
 * The final result returned by /api/import/extract
 */
export interface ImportResult {
  imported: CrmRecord[];
  skipped: SkippedRecord[];
  totalImported: number;
  totalSkipped: number;
}

/**
 * Response from /api/import/parse
 */
export interface ParseResult {
  columns: string[];
  rows: RawRow[];
  totalRows: number;
}
