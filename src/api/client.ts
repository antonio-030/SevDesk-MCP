import type { Logger } from '../config.js';
import type {
  QueryParams,
  SevDeskListResponse,
  SevDeskSingleResponse,
} from './types/common.js';
import { SevDeskApiError } from './types/common.js';

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 1;
const RETRY_DELAY_MS = 1_000;

export interface SevDeskClientOptions {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly logger: Logger;
  readonly timeoutMs?: number;
}

export interface SevDeskClient {
  getList<T>(endpoint: string, params?: QueryParams): Promise<SevDeskListResponse<T>>;
  getSingle<T>(endpoint: string, params?: QueryParams): Promise<T>;
  post<T>(endpoint: string, body: unknown, params?: QueryParams): Promise<T>;
  put<T>(endpoint: string, body: unknown, params?: QueryParams): Promise<T>;
  delete(endpoint: string): Promise<void>;
  postFormData<T>(endpoint: string, formData: FormData): Promise<T>;
}

export function createSevDeskClient(options: SevDeskClientOptions): SevDeskClient {
  const { apiKey, baseUrl, logger, timeoutMs = DEFAULT_TIMEOUT_MS } = options;

  const baseHeaders: Record<string, string> = {
    Authorization: apiKey,
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': 'sevdesk-mcp-server/0.1.0',
  };

  function buildUrl(endpoint: string, params?: QueryParams): string {
    const url = new URL(`${baseUrl}/${endpoint}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  async function request(
    method: string,
    endpoint: string,
    body?: unknown,
    params?: QueryParams,
  ): Promise<Response> {
    const url = buildUrl(endpoint, params);

    const init: RequestInit = {
      method,
      headers: baseHeaders,
      signal: AbortSignal.timeout(timeoutMs),
    };

    if (body !== undefined && (method === 'POST' || method === 'PUT')) {
      init.body = JSON.stringify(body);
    }

    let lastError: unknown;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (attempt > 0) {
        logger.warn(`Retrying ${method} ${endpoint} (attempt ${attempt + 1})`);
        await sleep(RETRY_DELAY_MS);
      }

      logger.debug(`${method} ${endpoint}`);

      try {
        const response = await fetch(url, init);

        if (response.ok) {
          logger.debug(`${method} ${endpoint} → ${response.status}`);
          return response;
        }

        // Parse error body for better messages
        let errorBody: unknown;
        try {
          errorBody = await response.json();
        } catch {
          errorBody = await response.text().catch(() => undefined);
        }

        const errorMessage = extractErrorMessage(errorBody) || response.statusText;

        // Only retry on 5xx server errors
        if (response.status >= 500 && attempt < MAX_RETRIES) {
          logger.warn(`${method} ${endpoint} → ${response.status} (will retry)`);
          lastError = new SevDeskApiError(errorMessage, response.status, endpoint, errorBody);
          continue;
        }

        throw new SevDeskApiError(errorMessage, response.status, endpoint, errorBody);
      } catch (error) {
        if (error instanceof SevDeskApiError) {
          throw error;
        }
        // Network errors, timeouts — retry on first attempt
        if (attempt < MAX_RETRIES) {
          lastError = error;
          continue;
        }
        throw error;
      }
    }

    throw lastError;
  }

  return {
    async getList<T>(endpoint: string, params?: QueryParams): Promise<SevDeskListResponse<T>> {
      const response = await request('GET', endpoint, undefined, params);
      return (await response.json()) as SevDeskListResponse<T>;
    },

    async getSingle<T>(endpoint: string, params?: QueryParams): Promise<T> {
      const response = await request('GET', endpoint, undefined, params);
      const data = (await response.json()) as SevDeskSingleResponse<T>;
      return data.objects;
    },

    async post<T>(endpoint: string, body: unknown, params?: QueryParams): Promise<T> {
      const response = await request('POST', endpoint, body, params);
      const data = (await response.json()) as SevDeskSingleResponse<T>;
      return data.objects;
    },

    async put<T>(endpoint: string, body: unknown, params?: QueryParams): Promise<T> {
      const response = await request('PUT', endpoint, body, params);
      const data = (await response.json()) as SevDeskSingleResponse<T>;
      return data.objects;
    },

    async delete(endpoint: string): Promise<void> {
      await request('DELETE', endpoint);
    },

    async postFormData<T>(endpoint: string, formData: FormData): Promise<T> {
      const url = buildUrl(endpoint);
      const { 'Content-Type': _, ...headersWithoutContentType } = baseHeaders;

      logger.debug(`POST (multipart) ${endpoint}`);

      const response = await fetch(url, {
        method: 'POST',
        headers: headersWithoutContentType,
        body: formData,
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        let errorBody: unknown;
        try {
          errorBody = await response.json();
        } catch {
          errorBody = await response.text().catch(() => undefined);
        }
        const errorMessage = extractErrorMessage(errorBody) || response.statusText;
        throw new SevDeskApiError(errorMessage, response.status, endpoint, errorBody);
      }

      const data = (await response.json()) as SevDeskSingleResponse<T>;
      return data.objects;
    },
  };
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === 'object' && 'error' in body) {
    const err = (body as Record<string, unknown>)['error'];
    if (typeof err === 'string') return err;
    if (err && typeof err === 'object' && 'message' in err) {
      return String((err as Record<string, unknown>)['message']);
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
