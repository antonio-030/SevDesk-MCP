import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';

export function registerWorkflowPrompts(server: McpServer, _ctx: ServerContext): void {
  // ── create-invoice-workflow ───────────────────────────────────
  server.registerPrompt(
    'create-invoice-workflow',
    {
      title: 'Create Invoice Workflow',
      description:
        'Step-by-step guided workflow for creating a new invoice. ' +
        'Handles contact lookup, address verification, and invoice creation.',
      argsSchema: {
        customer_name: z
          .string()
          .optional()
          .describe('Customer name to search for (optional)'),
      },
    },
    ({ customer_name }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: [
              'Please help me create a new invoice. Follow this workflow:',
              '',
              customer_name
                ? `1. Search for the customer "${customer_name}" using list-contacts with search parameter.`
                : '1. Ask me for the customer name, then search using list-contacts.',
              '2. Once the contact is identified, check their address using list-contact-addresses.',
              '   - If no address exists, ask me for the address and create one with create-contact-address.',
              '3. Check their email using list-communication-ways filtered by type EMAIL.',
              '4. Use get-next-invoice-number to preview the next invoice number.',
              '5. Ask me for the invoice details:',
              '   - Invoice date (or use today)',
              '   - Payment term (default: 14 days)',
              '   - Line items: name, quantity, unit price, tax rate',
              '   - Header text and footer text (optional)',
              '6. Create the invoice using create-invoice with the gathered data.',
              '7. Ask if I want to:',
              '   a) Leave it as draft',
              '   b) Mark it as sent (mark-invoice-as-sent)',
              '   c) Send it via email (send-invoice-email)',
              '',
              'Guide me through each step and confirm before creating.',
            ].join('\n'),
          },
        },
      ],
    }),
  );

  // ── book-expense-workflow ─────────────────────────────────────
  server.registerPrompt(
    'book-expense-workflow',
    {
      title: 'Book Expense Workflow',
      description:
        'Step-by-step guided workflow for recording an expense/receipt. ' +
        'Helps find the correct booking account and creates the voucher.',
      argsSchema: {
        description: z
          .string()
          .optional()
          .describe('Brief description of the expense (optional)'),
      },
    },
    ({ description }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: [
              description
                ? `Please help me book the following expense: "${description}"`
                : 'Please help me book a new expense/receipt.',
              '',
              'Follow this workflow:',
              '',
              '1. Ask me for the expense details if not provided:',
              '   - Supplier name or ID',
              '   - Date of the expense',
              '   - Amount (net or gross)',
              '   - What was purchased (to determine the booking account)',
              '2. Use get-expense-accounts to find the correct booking account (Buchungskonto).',
              '   - Suggest the most appropriate account based on the expense description.',
              '   - Common examples: Office supplies → 4930, Travel → 4660, Software → 4964',
              '3. Create the voucher using create-voucher with:',
              '   - credit_debit: "D" (debit/expense)',
              '   - The correct accounting_type_id from step 2',
              '   - Appropriate tax rate (19% standard, 7% reduced, 0% tax-free)',
              '4. Ask if I want to book the payment immediately:',
              '   - If yes, use list-check-accounts to show available bank accounts',
              '   - Then use book-voucher to record the payment',
              '',
              'Guide me through each step. Be specific about which booking account to use.',
            ].join('\n'),
          },
        },
      ],
    }),
  );
}
