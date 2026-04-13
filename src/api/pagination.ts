import type { PaginationParams, QueryParams } from './types/common.js';

export const DEFAULT_PAGE_LIMIT = 100;
export const MAX_PAGE_LIMIT = 1000;

/**
 * Merges pagination params into a query params object.
 * Clamps limit to the SevDesk maximum (1000).
 */
export function withPagination(params: QueryParams, pagination?: PaginationParams): QueryParams {
  const limit = Math.min(pagination?.limit ?? DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT);

  return {
    ...params,
    limit,
    offset: pagination?.offset ?? 0,
    countAll: pagination?.countAll ?? true,
  };
}
