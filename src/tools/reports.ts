import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import { toolError } from './tool-error.js';

export function registerReportTools(server: McpServer, ctx: ServerContext): void {
  // ── get-invoice-report ────────────────────────────────────────
  server.registerTool(
    'get-invoice-report',
    {
      title: 'Get Invoice Report',
      description:
        'Get a pre-built invoice list report from SevDesk. ' +
        'Supports filtering by date range, status, and contact.',
      inputSchema: z.object({
        start_date: z.string().describe('Report start date (YYYY-MM-DD)'),
        end_date: z.string().describe('Report end date (YYYY-MM-DD)'),
        contact_id: z.string().optional().describe('Filter by contact ID'),
        status: z.string().optional().describe('Filter by status (100, 200, 1000)'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ start_date, end_date, contact_id, status }) => {
      try {
        const sevQuery: Record<string, unknown> = {
          start: start_date,
          end: end_date,
        };
        if (contact_id) sevQuery['contact'] = contact_id;
        if (status) sevQuery['status'] = status;

        const result = await ctx.client.getSingle<unknown>('Report/invoicelist', {
          sevQuery: JSON.stringify(sevQuery),
        });

        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(result, null, 2) },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── get-voucher-report ────────────────────────────────────────
  server.registerTool(
    'get-voucher-report',
    {
      title: 'Get Voucher Report',
      description:
        'Get a pre-built voucher/expense list report from SevDesk. ' +
        'Supports filtering by date range and status.',
      inputSchema: z.object({
        start_date: z.string().describe('Report start date (YYYY-MM-DD)'),
        end_date: z.string().describe('Report end date (YYYY-MM-DD)'),
        status: z.string().optional().describe('Filter by status (50, 100, 1000)'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ start_date, end_date, status }) => {
      try {
        const sevQuery: Record<string, unknown> = {
          start: start_date,
          end: end_date,
        };
        if (status) sevQuery['status'] = status;

        const result = await ctx.client.getSingle<unknown>('Report/voucherlist', {
          sevQuery: JSON.stringify(sevQuery),
        });

        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(result, null, 2) },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
