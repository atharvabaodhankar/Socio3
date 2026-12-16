// mobile/src/types/api.ts
// Standardized API response, error, and status models for Socio3 Mobile

export type ApiErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR'
  | 'VALIDATION_ERROR'
  | 'UNKNOWN_ERROR';

export interface ApiError {
  code: ApiErrorCode;
  message: string;
  statusCode?: number;
  details?: unknown;
}

export interface ApiResponse<T = any> {
  success: boolean;
  ok: boolean;
  data?: T;
  error?: ApiError;
  status: number;
}
