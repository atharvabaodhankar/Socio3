// mobile/src/services/apiClient.ts
// Reusable Authenticated API Client for Socio3 Mobile

import { ENV } from '@/config/env';

type TokenGetter = () => Promise<string | null>;

class ApiClient {
  private getToken: TokenGetter | null = null;

  setTokenGetter(fn: TokenGetter) {
    this.getToken = fn;
  }

  async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<{ data?: T; error?: string; status: number; ok: boolean }> {
    const url = endpoint.startsWith('http') ? endpoint : `${ENV.BACKEND_URL}${endpoint}`;
    const headers = new Headers(options.headers || {});

    // Attach Content-Type for JSON unless FormData
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    // Attach Privy access token if authenticated
    if (this.getToken && !headers.has('Authorization')) {
      try {
        const token = await this.getToken();
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        }
      } catch (err) {
        console.warn('[ApiClient] Failed to obtain access token:', err);
      }
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      let json: any = null;
      try {
        json = await response.json();
      } catch {
        json = null;
      }

      if (!response.ok) {
        return {
          error: json?.error || `HTTP ${response.status}: ${response.statusText}`,
          status: response.status,
          ok: false,
        };
      }

      return {
        data: json as T,
        status: response.status,
        ok: true,
      };
    } catch (err: any) {
      return {
        error: err?.message || 'Network request failed',
        status: 0,
        ok: false,
      };
    }
  }

  get<T = any>(endpoint: string, headers?: Record<string, string>) {
    return this.request<T>(endpoint, { method: 'GET', headers });
  }

  post<T = any>(endpoint: string, body?: any, headers?: Record<string, string>) {
    return this.request<T>(endpoint, {
      method: 'POST',
      headers,
      body: body instanceof FormData ? body : JSON.stringify(body || {}),
    });
  }
}

export const apiClient = new ApiClient();
