import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import { toolError } from './tool-error.js';

export function registerExportTools(server: McpServer, ctx: ServerContext): void {
  // ── export-datev ──────────────────────────────────────────────
  server.registerTool(
    'export-datev',
    {
      title: 'Export DATEV CSV',
      description:
        'Start a DATEV CSV export job for the given date range. ' +
        'DATEV is the standard format for German tax advisors (Steuerberater). ' +
        'The export is async — returns a download URL when ready. ' +
        'Scope: "INVOICES", "VOUCHERS", or "ALL".',
      inputSchema: z.object({
        start_date: z.string().describe('Export start date (YYYY-MM-DD)'),
        end_date: z.string().describe('Export end date (YYYY-MM-DD)'),
        scope: z
          .enum(['INVOICES', 'VOUCHERS', 'ALL'])
          .optional()
          .describe('What to export (default: ALL)'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ start_date, end_date, scope }) => {
      try {
        const result = await ctx.client.getSingle<Record<string, unknown>>(
          'Export/datevCSV',
          {
            startDate: start_date,
            endDate: end_date,
            scope: scope ?? 'ALL',
          },
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: `DATEV export initiated:\n${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── export-invoices-csv ───────────────────────────────────────
  server.registerTool(
    'export-invoices-csv',
    {
      title: 'Export Invoices CSV',
      description:
        'Export invoices as CSV file. Returns the CSV data directly. ' +
        'Useful for reports and external analysis.',
      inputSchema: z.object({
        start_date: z.string().optional().describe('Filter from date (YYYY-MM-DD)'),
        end_date: z.string().optional().describe('Filter until date (YYYY-MM-DD)'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ start_date, end_date }) => {
      try {
        const params: Record<string, string> = {};
        if (start_date) params['startDate'] = start_date;
        if (end_date) params['endDate'] = end_date;

        const result = await ctx.client.getSingle<unknown>('Export/invoiceCsv', params);

        return {
          content: [
            {
              type: 'text' as const,
              text: typeof result === 'string' ? result : JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── export-vouchers-csv ───────────────────────────────────────
  server.registerTool(
    'export-vouchers-csv',
    {
      title: 'Export Vouchers CSV',
      description:
        'Export vouchers/expenses as CSV file. Returns the CSV data directly. ' +
        'Useful for expense reports and tax preparation.',
      inputSchema: z.object({
        start_date: z.string().optional().describe('Filter from date (YYYY-MM-DD)'),
        end_date: z.string().optional().describe('Filter until date (YYYY-MM-DD)'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ start_date, end_date }) => {
      try {
        const params: Record<string, string> = {};
        if (start_date) params['startDate'] = start_date;
        if (end_date) params['endDate'] = end_date;

        const result = await ctx.client.getSingle<unknown>('Export/voucherListCsv', params);

        return {
          content: [
            {
              type: 'text' as const,
              text: typeof result === 'string' ? result : JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
