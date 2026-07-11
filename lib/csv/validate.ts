import type { RawRow } from "@/lib/types";

/**
 * Basic sanity-check on parsed rows before sending to the AI.
 * Returns a list of issues — empty array = all good.
 */
export function validateParsedRows(
  columns: string[],
  rows: RawRow[]
): string[] {
  const issues: string[] = [];

  // Check for suspiciously generic headers (e.g. "Column1", "Field1")
  const genericPattern = /^(column|field|col)\s*\d+$/i;
  const genericHeaders = columns.filter((c) => genericPattern.test(c));
  if (genericHeaders.length === columns.length) {
    issues.push(
      "All column headers appear to be auto-generated (e.g. Column1, Column2). " +
        "The CSV may be missing a header row."
    );
  }

  // Warn if the CSV has more than 500 rows (it still works, just slow)
  if (rows.length > 500) {
    issues.push(
      `This CSV has ${rows.length} rows. Processing may take a while — only the first 500 rows will be imported per call.`
    );
  }

  return issues;
}
