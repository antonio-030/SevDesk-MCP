/**
 * SevDesk wraps all list responses in { objects: T[] }.
 * Single-object responses also use this pattern with a one-element array.
 */
export interface SevDeskListResponse<T> {
  readonly objects: readonly T[];
  readonly total?: number;
}

/**
 * Single-object response (e.g., GET /Invoice/{id}).
 * SevDesk returns { objects: T } (not an array) for single resources.
 */
export interface SevDeskSingleResponse<T> {
  readonly objects: T;
}

/**
 * SevDesk uses this pattern everywhere to reference related objects.
 * Example: an Invoice's "contact" field is { id: "123", objectName: "Contact" }.
 */
export interface ModelReference {
  readonly id: string;
  readonly objectName: string;
}

/**
 * Pagination parameters accepted by all list endpoints.
 */
export interface PaginationParams {
  readonly limit?: number;
  readonly offset?: number;
  readonly countAll?: boolean;
}

/**
 * Common fields shared by most SevDesk objects.
 */
export interface SevDeskBaseObject {
  readonly id: string;
  readonly objectName: string;
  readonly create: string;
  readonly update: string;
  readonly sevClient: ModelReference;
}

/**
 * Typed error thrown by the API client on non-2xx responses.
 */
export class SevDeskApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly endpoint: string,
    public readonly responseBody?: unknown,
  ) {
    super(`SevDesk API error ${statusCode} on ${endpoint}: ${message}`);
    this.name = 'SevDeskApiError';
  }
}

/**
 * Query parameters for filtering/embedding.
 * Values can be strings, numbers, booleans — native fetch handles serialization.
 */
export type QueryParams = Record<string, string | number | boolean | undefined>;
