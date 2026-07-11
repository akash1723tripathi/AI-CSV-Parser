import { NextResponse } from "next/server";

// ---------------------------------------------------------------------------
// Consistent API response envelope used by all routes.
// Keeping this in one place means changing the shape only requires editing here.
// ---------------------------------------------------------------------------

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  details?: string;
}

/**
 * Returns a 200 (or custom status) JSON response with a success envelope.
 */
export function apiSuccess<T>(data: T, status = 200): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json({ success: true, data }, { status });
}

/**
 * Returns a JSON error response with a consistent error envelope.
 * @param message - Short, user-facing error message
 * @param status  - HTTP status code (default 500)
 * @param details - Optional technical detail (e.g. zod error string)
 */
export function apiError(
  message: string,
  status = 500,
  details?: string
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    { success: false, error: message, ...(details ? { details } : {}) },
    { status }
  );
}
