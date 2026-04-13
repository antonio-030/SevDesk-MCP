import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskCheckAccount, SevDeskCheckAccountTransaction } from '../api/types/check-account.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerCheckAccountTools(server: McpServer, ctx: ServerContext): void {
  // ── list-check-accounts ────────────────────────────────────────
  server.registerTool(
    'list-check-accounts',
    {
      title: 'List Bank Accounts',
      description:
        'List all bank/check accounts (Konten) configured in SevDesk. ' +
        'Returns account name, type, currency, and status.',
      inputSchema: z.object({
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ limit, offset }) => {
      try {
        const params = withPagination({}, { limit, offset });
        const result = await ctx.client.getList<SevDeskCheckAccount>('CheckAccount', params);
        const accounts = result.objects.map(formatAccount);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, accounts },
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

  // ── get-check-account-balance ──────────────────────────────────
  server.registerTool(
    'get-check-account-balance',
    {
      title: 'Get Bank Account Balance',
      description:
        'Get the current balance of a bank account at a specific date. ' +
        'If no date is given, returns the current balance.',
      inputSchema: z.object({
        id: z.string().describe('The bank account ID'),
        date: z
          .string()
          .optional()
          .describe('Balance date (YYYY-MM-DD). Defaults to today.'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id, date }) => {
      try {
        const params = date ? { date } : {};
        const balance = await ctx.client.getSingle<unknown>(
          `CheckAccount/${id}/getBalanceAtDate`,
          params,
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ accountId: id, date: date ?? 'today', balance }, null, 2),
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── list-transactions ──────────────────────────────────────────
  server.registerTool(
    'list-transactions',
    {
      title: 'List Bank Transactions',
      description:
        'List transactions for a bank account. ' +
        'Supports filtering by date range and status.',
      inputSchema: z.object({
        check_account_id: z.string().describe('The bank account ID'),
        start_date: z
          .string()
          .optional()
          .describe('Filter from date (YYYY-MM-DD)'),
        end_date: z
          .string()
          .optional()
          .describe('Filter until date (YYYY-MM-DD)'),
        is_booked: z
          .boolean()
          .optional()
          .describe('Filter by booking status (true=booked, false=unbooked)'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ check_account_id, start_date, end_date, is_booked, limit, offset }) => {
      try {
        const params = withPagination(
          {
            'checkAccount[id]': check_account_id,
            'checkAccount[objectName]': 'CheckAccount',
            ...(start_date !== undefined && { startDate: start_date }),
            ...(end_date !== undefined && { endDate: end_date }),
            ...(is_booked !== undefined && { isBooked: is_booked }),
          },
          { limit, offset },
        );

        const result = await ctx.client.getList<SevDeskCheckAccountTransaction>(
          'CheckAccountTransaction',
          params,
        );

        const transactions = result.objects.map(formatTransaction);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, transactions },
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

  // ── get-transaction ───────────────────────────────────────────
  server.registerTool(
    'get-transaction',
    {
      title: 'Get Bank Transaction',
      description: 'Get a single bank transaction by ID with full details.',
      inputSchema: z.object({
        id: z.string().describe('The transaction ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const transaction = await ctx.client.getSingle<SevDeskCheckAccountTransaction>(
          `CheckAccountTransaction/${id}`,
        );
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(transaction, null, 2) }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── create-transaction ────────────────────────────────────────
  server.registerTool(
    'create-transaction',
    {
      title: 'Create Bank Transaction',
      description:
        'Create a new bank transaction manually. ' +
        'Status: 100=Created, 200=Linked/Booked.',
      inputSchema: z.object({
        check_account_id: z.string().describe('The bank account ID'),
        amount: z.number().describe('Transaction amount (positive=credit, negative=debit)'),
        value_date: z.string().describe('Value date (YYYY-MM-DD)'),
        payee_payer_name: z.string().optional().describe('Name of payee or payer'),
        payment_purpose: z.string().optional().describe('Payment purpose / reference text'),
        status: z
          .number()
          .optional()
          .describe('Status: 100=Created, 200=Linked/Booked (default: 100)'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ check_account_id, amount, value_date, payee_payer_name, payment_purpose, status }) => {
      try {
        const body = {
          checkAccount: { id: check_account_id, objectName: 'CheckAccount' },
          amount,
          valueDate: value_date,
          payeePayerName: payee_payer_name ?? null,
          paymtPurpose: payment_purpose ?? null,
          status: status ?? 100,
        };

        const transaction = await ctx.client.post<SevDeskCheckAccountTransaction>(
          'CheckAccountTransaction',
          body,
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: `Transaction created successfully:\n${JSON.stringify(formatTransaction(transaction), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── update-transaction ────────────────────────────────────────
  server.registerTool(
    'update-transaction',
    {
      title: 'Update Bank Transaction',
      description: 'Update an existing bank transaction. Only provided fields will be changed.',
      inputSchema: z.object({
        id: z.string().describe('The transaction ID to update'),
        amount: z.number().optional().describe('Transaction amount'),
        value_date: z.string().optional().describe('Value date (YYYY-MM-DD)'),
        payee_payer_name: z.string().optional().describe('Name of payee or payer'),
        payment_purpose: z.string().optional().describe('Payment purpose'),
        status: z.number().optional().describe('Status: 100=Created, 200=Linked/Booked'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        if (fields.amount !== undefined) body['amount'] = fields.amount;
        if (fields.value_date !== undefined) body['valueDate'] = fields.value_date;
        if (fields.payee_payer_name !== undefined) body['payeePayerName'] = fields.payee_payer_name;
        if (fields.payment_purpose !== undefined) body['paymtPurpose'] = fields.payment_purpose;
        if (fields.status !== undefined) body['status'] = fields.status;

        const transaction = await ctx.client.put<SevDeskCheckAccountTransaction>(
          `CheckAccountTransaction/${id}`,
          body,
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: `Transaction updated successfully:\n${JSON.stringify(formatTransaction(transaction), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function formatAccount(
  a: SevDeskCheckAccount,
): Record<string, string | null> {
  return {
    id: a.id,
    name: a.name,
    type: a.type,
    currency: a.currency,
    status: a.status,
    defaultAccount: a.defaultAccount,
  };
}

function formatTransaction(
  t: SevDeskCheckAccountTransaction,
): Record<string, string | null> {
  return {
    id: t.id,
    valueDate: t.valueDate,
    amount: t.amount,
    payeePayerName: t.payeePayerName,
    purpose: t.paymtPurpose,
    status: t.status,
    accountId: t.checkAccount.id,
  };
}

