import { SevDeskApiError } from '../api/types/common.js';

export function toolError(error: unknown): {
  isError: true;
  content: { type: 'text'; text: string }[];
} {
  const message =
    error instanceof SevDeskApiError
      ? `SevDesk API Error (${error.statusCode}): ${error.message}`
      : error instanceof Error
        ? error.message
        : 'Unknown error occurred';

  return {
    isError: true,
    content: [{ type: 'text' as const, text: message }],
  };
}
