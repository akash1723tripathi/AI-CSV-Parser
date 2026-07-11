import Papa, { type ParseResult as PapaParseResult } from "papaparse";
import type { RawRow } from "@/lib/types";

// ---------------------------------------------------------------------------
// How papaparse handles CSV edge cases:
//
// Quoted fields with embedded commas:
//   "Smith, John",john@example.com  →  papaparse correctly keeps "Smith, John"
//   as a single field because the outer quotes are the CSV quoting mechanism.
//
// Quoted fields with embedded newlines:
//   "Line one\nLine two",col2       →  papaparse includes the newline INSIDE
//   the field value. Since our CRM output must be CSV-safe, the AI prompt
//   instructs the model to escape newlines as \n in crm_note.
//
// Malformed CSVs (unclosed quote, wrong delimiter):
//   papaparse is lenient by design. It returns partial data + an errors array
//   rather than throwing. We surface those errors so the API route can decide
//   whether to abort or warn.
// ---------------------------------------------------------------------------

export interface CsvParseSuccess {
  ok: true;
  columns: string[];
  rows: RawRow[];
  totalRows: number;
  warnings: string[]; // non-fatal parse warnings
}

export interface CsvParseError {
  ok: false;
  error: string;
}

export type CsvParseResult = CsvParseSuccess | CsvParseError;

/**
 * Parses a raw CSV string into an array of plain row objects.
 * Column headers are used as keys; values are always strings.
 *
 * @param csvString - The raw CSV text content
 * @returns CsvParseResult — either success with rows or a fatal error
 */
export function parseCsvString(csvString: string): CsvParseResult {
  if (!csvString || csvString.trim().length === 0) {
    return { ok: false, error: "The uploaded CSV file is empty." };
  }

  // papaparse.parse() with { header: true } returns ParseResult<RawRow>
  // We must type the call explicitly to avoid the void overload being chosen.
  const result: PapaParseResult<RawRow> = Papa.parse<RawRow>(csvString, {
    header: true,            // Use first row as keys
    skipEmptyLines: true,    // Ignore blank lines (common in exported CSVs)
    transformHeader: (h: string) => h.trim(), // Strip whitespace from header names
    transform: (value: string) => value.trim(), // Strip whitespace from cell values
  });

  // Surface fatal errors
  const fatalErrors = result.errors.filter(
    (e) => e.type === "Delimiter" || e.type === "Quotes"
  );
  if (fatalErrors.length > 0 && result.data.length === 0) {
    return {
      ok: false,
      error: `CSV parse failed: ${fatalErrors[0].message}`,
    };
  }

  if (result.data.length === 0) {
    return {
      ok: false,
      error: "The CSV file has no data rows (only a header, or completely empty).",
    };
  }

  // Column names from the parsed meta
  const columns: string[] = result.meta.fields ?? Object.keys(result.data[0] ?? {});

  if (columns.length === 0) {
    return {
      ok: false,
      error: "Could not detect any column headers in the CSV file.",
    };
  }

  // Non-fatal warnings (e.g. a row with the wrong number of fields)
  const warnings = result.errors
    .filter((e) => e.type !== "Delimiter" && e.type !== "Quotes")
    .map((e) => `Row ${e.row ?? "?"}: ${e.message}`);

  // ---------------------------------------------------------------------------
  // SANITIZE: papaparse can store `undefined` for columns that are missing in a
  // given row (fewer fields than headers) and stores a `string[]` under the key
  // `__parsed_extra` for rows with MORE fields than headers.
  // Both of these make downstream z.record(z.string()) validation fail.
  //
  // Fix: coerce every value to a string and strip __parsed_extra entirely.
  // ---------------------------------------------------------------------------
  const sanitizedRows: RawRow[] = result.data.map((row) => {
    const clean: RawRow = {};
    for (const [key, value] of Object.entries(row)) {
      if (key === "__parsed_extra") continue;           // drop extra-column array
      clean[key] = value == null ? "" : String(value); // coerce undefined/null → ""
    }
    return clean;
  });

  return {
    ok: true,
    columns,
    rows: sanitizedRows,
    totalRows: sanitizedRows.length,
    warnings,
  };
}
