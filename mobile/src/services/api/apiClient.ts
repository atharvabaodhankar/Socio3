// mobile/src/services/api/apiClient.ts
// Centralized Robust API Client for Socio3 Mobile

import { ENV } from '@/config/env';
import { ApiResponse, ApiError, ApiErrorCode } from '@/types/api';

export interface RequestConfig extends Omit<RequestInit, 'body'> {
  body?: any;
  timeoutMs?: number;
  authToken?: string | null;
  signal?: AbortSignal;
}

export class ApiClient {
  private baseUrl: string;
  private defaultTimeoutMs: number;
  private authTokenGetter: (() => Promise<string | null>) | null = null;

  constructor(baseUrl: string = ENV.BACKEND_URL, defaultTimeoutMs: number = 10000) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.defaultTimeoutMs = defaultTimeoutMs;
  }

  setAuthTokenGetter(getter: () => Promise<string | null>) {
    this.authTokenGetter = getter;
  }

  // Alias for backward compatibility
  setTokenGetter(getter: () => Promise<string | null>) {
    this.setAuthTokenGetter(getter);
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  setBaseUrl(url: string) {
    this.baseUrl = url.replace(/\/$/, '');
  }

  /**
   * Normalizes any HTTP, parsing, or network error into a standardized, safe ApiError
   */
  normalizeError(error: unknown, status: number = 0): ApiError {
    if (error && typeof error === 'object' && 'code' in error && 'message' in error) {
      return error as ApiError;
    }

    if (error instanceof Error) {
      if (error.name === 'AbortError' || error.message.includes('timeout')) {
        return {
          code: 'TIMEOUT',
          message: 'Request timed out. Please check your network connection.',
          statusCode: 408,
        };
      }
      if (
        error.message.includes('Network request failed') ||
        error.message.includes('Failed to fetch')
      ) {
        return {
          code: 'NETWORK_ERROR',
          message: 'Unable to connect to Socio3 services. Please verify your internet connection.',
          statusCode: 0,
        };
      }
    }

    switch (status) {
      case 401:
        return {
          code: 'UNAUTHORIZED',
          message: 'Session expired or unauthenticated. Please sign in again.',
          statusCode: 401,
        };
      case 403:
        return {
          code: 'FORBIDDEN',
          message: 'You do not have permission to perform this action.',
          statusCode: 403,
        };
      case 404:
        return {
          code: 'NOT_FOUND',
          message: 'Requested resource was not found.',
          statusCode: 404,
        };
      case 429:
        return {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please slow down and try again shortly.',
          statusCode: 429,
        };
      case 500:
      case 502:
      case 503:
      case 504:
        return {
          code: 'SERVER_ERROR',
          message:
            'Socio3 service is temporarily experiencing difficulties. Please try again later.',
          statusCode: status,
        };
      default:
        return {
          code: 'UNKNOWN_ERROR',
          message:
            typeof error === 'string'
              ? error
              : (error as any)?.message || 'An unexpected error occurred.',
          statusCode: status,
        };
    }
  }

  async request<T = any>(endpoint: string, config: RequestConfig = {}): Promise<ApiResponse<T>> {
    const url = endpoint.startsWith('http')
      ? endpoint
      : `${this.baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
    const timeoutMs = config.timeoutMs || this.defaultTimeoutMs;

    // Support caller cancellation signal or internal timeout
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    if (config.signal) {
      config.signal.addEventListener('abort', () => controller.abort());
    }

    const headers = new Headers(config.headers || {});

    // Default to JSON unless FormData
    if (!headers.has('Content-Type') && !(config.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    // Attach Bearer token from caller config or centralized auth getter
    if (!headers.has('Authorization')) {
      let token = config.authToken;
      if (!token && this.authTokenGetter) {
        try {
          token = await this.authTokenGetter();
        } catch {
          // Token getter failed; proceed unauthenticated
        }
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    try {
      const response = await fetch(url, {
        ...config,
        headers,
        signal: controller.signal,
        body:
          config.body instanceof FormData
            ? config.body
            : config.body
            ? JSON.stringify(config.body)
            : undefined,
      });

      clearTimeout(timer);

      // Handle 204 No Content
      if (response.status === 204) {
        return {
          success: true,
          ok: true,
          data: undefined,
          status: 204,
        };
      }

      let parsed: any = null;
      const text = await response.text();
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
        }
      }

      if (!response.ok) {
        const errorMsg = parsed?.error || parsed?.message;
        const normalized = this.normalizeError(errorMsg, response.status);
        return {
          success: false,
          ok: false,
          error: normalized,
          status: response.status,
        };
      }

      return {
        success: true,
        ok: true,
        data: parsed as T,
        status: response.status,
      };
    } catch (err: any) {
      clearTimeout(timer);
      const normalized = this.normalizeError(err, 0);
      return {
        success: false,
        ok: false,
        error: normalized,
        status: normalized.statusCode || 0,
      };
    }
  }

  /**
   * Multipart upload through React Native's own XMLHttpRequest.
   *
   * Expo replaces the global fetch with expo/fetch, which cannot send React Native
   * file parts ({ uri, name, type }) and throws "Unsupported FormDataPart
   * implementation". XMLHttpRequest still uses React Native's networking, which
   * streams file://, content:// and data: URIs straight from disk.
   */
  async upload<T = any>(
    endpoint: string,
    formData: FormData,
    config: { timeoutMs?: number; authToken?: string | null } = {}
  ): Promise<ApiResponse<T>> {
    const url = endpoint.startsWith('http')
      ? endpoint
      : `${this.baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

    let token = config.authToken;
    if (!token && this.authTokenGetter) {
      try {
        token = await this.authTokenGetter();
      } catch {
        // Token getter failed; proceed unauthenticated
      }
    }

    return new Promise<ApiResponse<T>>((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.timeout = config.timeoutMs || 60000;
      xhr.setRequestHeader('Accept', 'application/json');
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      const fail = (message: string) => {
        const normalized = this.normalizeError(new Error(message), 0);
        resolve({ success: false, ok: false, error: normalized, status: normalized.statusCode || 0 });
      };

      xhr.onload = () => {
        let parsed: any = null;
        const text = xhr.responseText;
        if (text) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ success: true, ok: true, data: parsed as T, status: xhr.status });
          return;
        }
        const errorMsg = parsed?.error || parsed?.message;
        resolve({
          success: false,
          ok: false,
          error: this.normalizeError(errorMsg, xhr.status),
          status: xhr.status,
        });
      };
      xhr.onerror = () => fail('Network request failed');
      xhr.ontimeout = () => fail('Request timeout');
      xhr.send(formData);
    });
  }

  private normalizeConfig(
    config?: Omit<RequestConfig, 'body' | 'method'> | Record<string, string>
  ): RequestConfig {
    if (!config) return {};
    if ('headers' in config || 'timeoutMs' in config || 'authToken' in config || 'signal' in config) {
      return config as RequestConfig;
    }
    return { headers: config as Record<string, string> };
  }

  get<T = any>(
    endpoint: string,
    config?: Omit<RequestConfig, 'body' | 'method'> | Record<string, string>
  ) {
    return this.request<T>(endpoint, { ...this.normalizeConfig(config), method: 'GET' });
  }

  post<T = any>(
    endpoint: string,
    body?: any,
    config?: Omit<RequestConfig, 'body' | 'method'> | Record<string, string>
  ) {
    return this.request<T>(endpoint, { ...this.normalizeConfig(config), method: 'POST', body });
  }

  put<T = any>(
    endpoint: string,
    body?: any,
    config?: Omit<RequestConfig, 'body' | 'method'> | Record<string, string>
  ) {
    return this.request<T>(endpoint, { ...this.normalizeConfig(config), method: 'PUT', body });
  }

  delete<T = any>(
    endpoint: string,
    config?: Omit<RequestConfig, 'body' | 'method'> | Record<string, string>
  ) {
    return this.request<T>(endpoint, { ...this.normalizeConfig(config), method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
