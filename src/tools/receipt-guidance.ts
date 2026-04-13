import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import { toolError } from './tool-error.js';

export function registerReceiptGuidanceTools(server: McpServer, ctx: ServerContext): void {
  // ── get-expense-accounts ──────────────────────────────────────
  server.registerTool(
    'get-expense-accounts',
    {
      title: 'Get Expense Booking Accounts',
      description:
        'Get the list of valid booking accounts (Buchungskonten) for expenses. ' +
        'Use this to find the correct accounting_type_id when creating vouchers with creditDebit="D". ' +
        'Returns account names, numbers, and associated tax rates.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async () => {
      try {
        const result = await ctx.client.getList<Record<string, unknown>>(
          'ReceiptGuidance/forExpense',
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.objects.length, accounts: result.objects },
                null,
                2,
              ),
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── get-revenue-accounts ──────────────────────────────────────
  server.registerTool(
    'get-revenue-accounts',
    {
      title: 'Get Revenue Booking Accounts',
      description:
        'Get the list of valid booking accounts (Buchungskonten) for revenues. ' +
        'Use this to find the correct accounting_type_id when creating vouchers with creditDebit="C". ' +
        'Returns account names, numbers, and associated tax rates.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async () => {
      try {
        const result = await ctx.client.getList<Record<string, unknown>>(
          'ReceiptGuidance/forRevenue',
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.objects.length, accounts: result.objects },
                null,
                2,
              ),
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── get-account-guidance ──────────────────────────────────────
  server.registerTool(
    'get-account-guidance',
    {
      title: 'Get Account Guidance by Number',
      description:
        'Look up a specific booking account by its account number. ' +
        'Returns details about the account including valid tax rates and settings.',
      inputSchema: z.object({
        account_number: z.string().describe('The accounting number to look up (e.g. "4400" for revenue)'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ account_number }) => {
      try {
        const result = await ctx.client.getList<Record<string, unknown>>(
          `ReceiptGuidance/forAccountNumber`,
          { accountNumber: account_number },
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(result.objects, null, 2),
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
