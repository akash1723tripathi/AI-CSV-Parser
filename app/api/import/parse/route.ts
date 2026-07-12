import { NextRequest } from "next/server";
import { parseCsvString } from "@/lib/csv/parse";
import { validateParsedRows } from "@/lib/csv/validate";
import { apiSuccess, apiError } from "@/lib/api/response";

// ---------------------------------------------------------------------------
// Contract:
//   POST /api/import/parse
//   Content-Type: multipart/form-data
//   Body: FormData with key "file" containing a .csv file
//
//   Success response: { success: true, data: { columns, rows, totalRows, warnings } }
//   Error responses:
//     400 — no file, wrong type, empty CSV, parse error
//     413 — file exceeds 5MB
// ---------------------------------------------------------------------------

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(req: NextRequest) {
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return apiError("Could not read the uploaded form data.", 400);
  }

  const file = formData.get("file");

  if (!file || !(file instanceof File)) {
    return apiError("No CSV file found in the request. Include the file under the key 'file'.", 400);
  }

  // Server-side file size guard (client-side can be bypassed)
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return apiError(
      `File is too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum allowed size is 5MB.`,
      413
    );
  }

  if (!file.name.toLowerCase().endsWith(".csv")) {
    return apiError("Only .csv files are supported.", 400);
  }

  let csvText: string;
  try {
    csvText = await file.text();
  } catch {
    return apiError("Failed to read the uploaded file.", 400);
  }

  const parseResult = parseCsvString(csvText);

  if (!parseResult.ok) {
    return apiError(parseResult.error, 400);
  }

  const validationWarnings = validateParsedRows(parseResult.columns, parseResult.rows);

  // Cap rows at 200 — on a free-tier Gemini key + Vercel's 60s serverless
  // timeout, we cannot reliably process more than ~200 rows in a single request.
  const cappedRows = parseResult.rows.slice(0, 200);

  return apiSuccess({
    columns: parseResult.columns,
    rows: cappedRows,
    totalRows: cappedRows.length,
    totalRowsOriginal: parseResult.rows.length,
    warnings: [...parseResult.warnings, ...validationWarnings],
  });
}
