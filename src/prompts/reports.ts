import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';

export function registerReportPrompts(server: McpServer, _ctx: ServerContext): void {
  // ── monthly-summary ───────────────────────────────────────────
  server.registerPrompt(
    'monthly-summary',
    {
      title: 'Monthly Financial Summary',
      description:
        'Generate a comprehensive summary of invoices and expenses for a given month. ' +
        'Analyzes revenue, expenses, outstanding payments, and key metrics.',
      argsSchema: {
        month: z.string().describe('Month in YYYY-MM format (e.g. "2026-04")'),
      },
    },
    ({ month }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: [
              `Please create a financial summary for ${month}. Follow these steps:`,
              '',
              '1. Use list-invoices with start_date and end_date for the given month to get all invoices.',
              '2. Use list-vouchers with start_date and end_date for the given month to get all expenses.',
              '3. Use list-check-accounts and get-check-account-balance to get current bank balances.',
              '',
              'Then compile a summary including:',
              '- Total revenue (sum of all invoices)',
              '- Total expenses (sum of all vouchers/Belege)',
              '- Net profit/loss',
              '- Number of invoices by status (Draft, Open, Paid)',
              '- Outstanding receivables (unpaid invoices)',
              '- Outstanding payables (unpaid vouchers)',
              '- Current bank account balances',
              '',
              'Format the summary in a clear table format. All amounts in EUR.',
            ].join('\n'),
          },
        },
      ],
    }),
  );

  // ── outstanding-invoices ──────────────────────────────────────
  server.registerPrompt(
    'outstanding-invoices',
    {
      title: 'Outstanding Invoices Report',
      description:
        'Analyze all open/unpaid invoices. Identifies overdue items and suggests follow-up actions.',
    },
    () => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: [
              'Please analyze all outstanding invoices. Follow these steps:',
              '',
              '1. Use list-invoices with status=200 to get all open/unpaid invoices.',
              '2. For each invoice, check if it is overdue (invoice date + payment term < today).',
              '',
              'Then provide:',
              '- A list of all open invoices sorted by age (oldest first)',
              '- Total outstanding amount',
              '- Which invoices are overdue and by how many days',
              '- Suggested next actions (send reminder, follow up, escalate)',
              '- For overdue invoices, suggest using create-invoice-reminder if available',
              '',
              "Today's date should be used as the reference for overdue calculation.",
            ].join('\n'),
          },
        },
      ],
    }),
  );

  // ── expense-analysis ──────────────────────────────────────────
  server.registerPrompt(
    'expense-analysis',
    {
      title: 'Expense Analysis',
      description:
        'Analyze expenses/vouchers for a given date range. Groups by category and identifies trends.',
      argsSchema: {
        start_date: z.string().describe('Start date (YYYY-MM-DD)'),
        end_date: z.string().describe('End date (YYYY-MM-DD)'),
      },
    },
    ({ start_date, end_date }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: [
              `Please analyze expenses from ${start_date} to ${end_date}. Follow these steps:`,
              '',
              '1. Use list-vouchers with credit_debit="D" and the date range to get all expenses.',
              '2. Use get-voucher for each voucher to see position details and booking accounts.',
              '',
              'Then provide:',
              '- Total expenses for the period',
              '- Breakdown by supplier (who did we pay the most?)',
              '- Breakdown by booking account/category if available',
              '- Largest individual expenses',
              '- Expenses still unpaid (status != 1000)',
              '- Average expense amount',
              '',
              'Format as a clear report with tables where appropriate.',
            ].join('\n'),
          },
        },
      ],
    }),
  );
}
