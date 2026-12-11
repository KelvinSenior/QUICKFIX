import { HttpErrorResponse } from '@angular/common/http';

/** All API calls are relative to this path, served from the same origin as the app. */
export const API_URL = '/api/v1';

/** The error body every Quickfix API error returns (see backend apps/core/exceptions.py). */
export interface ApiError {
  status: number;
  code: string;
  detail: string;
  errors?: Record<string, string[]>;
}

const NETWORK_MESSAGE = "We couldn't reach Quickfix. Check your connection and try again.";
const SERVER_MESSAGE = 'Something went wrong on our side. Please try again in a moment.';
const THROTTLED_MESSAGE = 'Too many attempts. Please wait a minute and try again.';

function isApiErrorBody(body: unknown): body is Omit<ApiError, 'status'> {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as Record<string, unknown>)['code'] === 'string' &&
    typeof (body as Record<string, unknown>)['detail'] === 'string'
  );
}

/** Normalise anything thrown by HttpClient into an ApiError with a user-safe message. */
export function toApiError(error: unknown): ApiError {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: 0, code: 'unknown_error', detail: SERVER_MESSAGE };
  }
  if (error.status === 0) {
    return { status: 0, code: 'network_error', detail: NETWORK_MESSAGE };
  }
  if (error.status === 429) {
    return { status: 429, code: 'throttled', detail: THROTTLED_MESSAGE };
  }
  if (error.status >= 500 || !isApiErrorBody(error.error)) {
    return { status: error.status, code: 'server_error', detail: SERVER_MESSAGE };
  }
  return { status: error.status, ...error.error };
}
