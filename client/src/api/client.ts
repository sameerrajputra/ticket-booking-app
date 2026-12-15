
import type { ApiErrorCode } from './types';

export class ApiError extends Error {
  readonly statusCode: number;
  readonly errorCode: ApiErrorCode | undefined;
  readonly details: unknown;

  constructor(
    statusCode: number,
    message: string,
    errorCode?: ApiErrorCode,
    details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
  }
}

interface ApiResponse<T> {
  message: string;
  data: T;
}

interface ApiErrorResponse {
  message: string;
  errorCode?: ApiErrorCode;
  details?: unknown;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError(
      0,
      'Could not reach the server. Check your connection.',
      'NETWORK_ERROR',
    );
  }

  let body: ApiResponse<T> | ApiErrorResponse;

  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      response.status,
      `Unexpected server response (HTTP ${response.status}).`,
      'UNEXPECTED_RESPONSE',
    );
  }

  if (!response.ok) {
    const error = body as ApiErrorResponse;

    throw new ApiError(
      response.status,
      error.message || 'Something went wrong.',
      error.errorCode,
      error.details,
    );
  }

  return (body as ApiResponse<T>).data;
}
