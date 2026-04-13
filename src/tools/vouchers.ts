import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskVoucher } from '../api/types/voucher.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerVoucherTools(server: McpServer, ctx: ServerContext): void {
  // ── list-vouchers ──────────────────────────────────────────────
  server.registerTool(
    'list-vouchers',
    {
      title: 'List Vouchers',
      description:
        'List vouchers (Belege/expenses) from SevDesk. ' +
        'Status codes: 50=Draft, 100=Unpaid, 1000=Paid. ' +
        'creditDebit: "C"=Credit (revenue), "D"=Debit (expense).',
      inputSchema: z.object({
        status: z
          .enum(['50', '100', '1000'])
          .optional()
          .describe('Filter by status: 50=Draft, 100=Unpaid, 1000=Paid'),
        credit_debit: z
          .enum(['C', 'D'])
          .optional()
          .describe('C=Credit/Revenue, D=Debit/Expense'),
        supplier_id: z.string().optional().describe('Filter by supplier contact ID'),
        start_date: z
          .string()
          .optional()
          .describe('Filter vouchers from this date (YYYY-MM-DD)'),
        end_date: z
          .string()
          .optional()
          .describe('Filter vouchers until this date (YYYY-MM-DD)'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ status, credit_debit, supplier_id, start_date, end_date, limit, offset }) => {
      try {
        const params = withPagination(
          {
            ...(status !== undefined && { status }),
            ...(credit_debit !== undefined && { creditDebit: credit_debit }),
            ...(supplier_id !== undefined && { 'supplier[id]': supplier_id }),
            ...(supplier_id !== undefined && { 'supplier[objectName]': 'Contact' }),
            ...(start_date !== undefined && { startDate: start_date }),
            ...(end_date !== undefined && { endDate: end_date }),
          },
          { limit, offset },
        );

        const result = await ctx.client.getList<SevDeskVoucher>('Voucher', params);
        const vouchers = result.objects.map(formatVoucher);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, vouchers },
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

  // ── get-voucher ────────────────────────────────────────────────
  server.registerTool(
    'get-voucher',
    {
      title: 'Get Voucher',
      description: 'Get a single voucher by ID with full details including all positions.',
      inputSchema: z.object({
        id: z.string().describe('The voucher ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const voucher = await ctx.client.getSingle<SevDeskVoucher>(`Voucher/${id}`);

        const positions = await ctx.client.getList<Record<string, unknown>>('VoucherPos', {
          'voucher[id]': id,
          'voucher[objectName]': 'Voucher',
          limit: 100,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { voucher, positions: positions.objects },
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

  // ── create-voucher ─────────────────────────────────────────────
  server.registerTool(
    'create-voucher',
    {
      title: 'Create Voucher',
      description:
        'Create a new voucher (expense/receipt) in SevDesk via the Factory endpoint. ' +
        'creditDebit: "D" for expenses (Ausgaben), "C" for revenue (Einnahmen). ' +
        'voucherType: "VOU" for standard voucher. ' +
        'Each position requires an accountingType ID (Buchungskonto).',
      inputSchema: z.object({
        voucher_date: z.string().describe('Voucher date (YYYY-MM-DD)'),
        supplier_id: z.number().optional().describe('Supplier contact ID'),
        supplier_name: z
          .string()
          .optional()
          .describe('Supplier name (used if no supplier_id given)'),
        description: z.string().optional().describe('Voucher description'),
        credit_debit: z
          .enum(['C', 'D'])
          .describe('C=Credit/Revenue, D=Debit/Expense'),
        tax_type: z
          .string()
          .optional()
          .describe('Tax type: "default", "eu", "noteu", "custom" (default: "default")'),
        currency: z.string().optional().describe('Currency code (default: "EUR")'),
        status: z
          .number()
          .optional()
          .describe('Status: 50=Draft, 100=Unpaid (default: 100)'),
        positions: z
          .array(
            z.object({
              accounting_type_id: z
                .number()
                .describe('Booking account ID (Buchungskonto)'),
              tax_rate: z.number().describe('Tax rate percentage (e.g. 19)'),
              sum: z.number().describe('Amount for this position'),
              net: z
                .boolean()
                .optional()
                .describe('Is the sum a net amount? (default: true)'),
              comment: z.string().optional().describe('Comment for this position'),
            }),
          )
          .min(1)
          .describe('Voucher positions (at least one required)'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const body = {
          voucher: {
            objectName: 'Voucher' as const,
            voucherDate: args.voucher_date,
            supplier: args.supplier_id
              ? { id: args.supplier_id, objectName: 'Contact' as const }
              : null,
            supplierName: args.supplier_name ?? null,
            description: args.description,
            status: args.status ?? 100,
            taxType: args.tax_type ?? 'default',
            creditDebit: args.credit_debit,
            voucherType: 'VOU',
            currency: args.currency ?? 'EUR',
            mapAll: true as const,
          },
          voucherPosSave: args.positions.map((pos) => ({
            objectName: 'VoucherPos' as const,
            accountingType: { id: pos.accounting_type_id, objectName: 'AccountingType' as const },
            taxRate: pos.tax_rate,
            sum: pos.sum,
            net: pos.net ?? true,
            comment: pos.comment,
            mapAll: true as const,
          })),
          voucherPosDelete: null,
        };

        const voucher = await ctx.client.post<SevDeskVoucher>(
          'Voucher/Factory/saveVoucher',
          body,
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: `Voucher created successfully:\n${JSON.stringify(formatVoucher(voucher), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── book-voucher ───────────────────────────────────────────────
  server.registerTool(
    'book-voucher',
    {
      title: 'Book Voucher Payment',
      description:
        'Book a payment for a voucher. ' +
        'This marks the voucher (or part of it) as paid.',
      inputSchema: z.object({
        id: z.string().describe('The voucher ID'),
        amount: z.number().describe('Amount to book'),
        date: z.string().describe('Payment date (YYYY-MM-DD)'),
        check_account_id: z.string().describe('Bank account ID'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ id, amount, date, check_account_id }) => {
      try {
        await ctx.client.put(`Voucher/${id}/bookAmount`, {
          amount,
          date,
          type: 'N',
          checkAccount: { id: check_account_id, objectName: 'CheckAccount' },
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: `Payment of ${amount} booked for voucher ${id} on ${date}.`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── update-voucher ────────────────────────────────────────────
  server.registerTool(
    'update-voucher',
    {
      title: 'Update Voucher',
      description:
        'Update an existing voucher. Only provided fields will be changed. ' +
        'For changing positions, use create-voucher with the full new state.',
      inputSchema: z.object({
        id: z.string().describe('The voucher ID to update'),
        voucher_date: z.string().optional().describe('Voucher date (YYYY-MM-DD)'),
        supplier_id: z.number().optional().describe('Supplier contact ID'),
        supplier_name: z.string().optional().describe('Supplier name'),
        description: z.string().optional().describe('Voucher description'),
        status: z.number().optional().describe('Status: 50=Draft, 100=Unpaid'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        if (fields.voucher_date !== undefined) body['voucherDate'] = fields.voucher_date;
        if (fields.supplier_id !== undefined) {
          body['supplier'] = { id: fields.supplier_id, objectName: 'Contact' };
        }
        if (fields.supplier_name !== undefined) body['supplierName'] = fields.supplier_name;
        if (fields.description !== undefined) body['description'] = fields.description;
        if (fields.status !== undefined) body['status'] = fields.status;

        const voucher = await ctx.client.put<SevDeskVoucher>(`Voucher/${id}`, body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Voucher updated successfully:\n${JSON.stringify(formatVoucher(voucher), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── reset-voucher-to-draft ────────────────────────────────────
  server.registerTool(
    'reset-voucher-to-draft',
    {
      title: 'Reset Voucher to Draft',
      description:
        'Reset a voucher back to Draft status (50). ' +
        'Only works for unpaid vouchers.',
      inputSchema: z.object({
        id: z.string().describe('The voucher ID to reset'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        await ctx.client.put(`Voucher/${id}/resetToDraft`, {});
        return {
          content: [{ type: 'text' as const, text: `Voucher ${id} reset to Draft status.` }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function formatVoucher(
  v: SevDeskVoucher,
): Record<string, string | number | null | undefined> {
  return {
    id: v.id,
    voucherDate: v.voucherDate,
    supplierName: v.supplierName,
    supplier: v.supplier?.id ?? null,
    description: v.description,
    status: v.status,
    statusLabel: voucherStatusLabel(v.status),
    creditDebit: v.creditDebit,
    currency: v.currency,
    sumNet: v.sumNet,
    sumGross: v.sumGross,
    sumTax: v.sumTax,
    paidAmount: v.paidAmount,
  };
}

function voucherStatusLabel(status: string): string {
  switch (status) {
    case '50':
      return 'Draft';
    case '100':
      return 'Unpaid';
    case '1000':
      return 'Paid';
    default:
      return `Unknown (${status})`;
  }
}

