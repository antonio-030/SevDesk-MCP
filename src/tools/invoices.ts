import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskInvoice } from '../api/types/invoice.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerInvoiceTools(server: McpServer, ctx: ServerContext): void {
  // ── list-invoices ──────────────────────────────────────────────
  server.registerTool(
    'list-invoices',
    {
      title: 'List Invoices',
      description:
        'List invoices from SevDesk with optional filters. ' +
        'Status codes: 100=Draft, 200=Open/Unpaid, 1000=Paid. ' +
        'Returns paginated results with key financial data.',
      inputSchema: z.object({
        status: z
          .enum(['100', '200', '1000'])
          .optional()
          .describe('Filter by status: 100=Draft, 200=Open, 1000=Paid'),
        contact_id: z.string().optional().describe('Filter by contact/customer ID'),
        invoice_number: z.string().optional().describe('Search by invoice number'),
        start_date: z
          .string()
          .optional()
          .describe('Filter invoices from this date (YYYY-MM-DD)'),
        end_date: z
          .string()
          .optional()
          .describe('Filter invoices until this date (YYYY-MM-DD)'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ status, contact_id, invoice_number, start_date, end_date, limit, offset }) => {
      try {
        const params = withPagination(
          {
            ...(status !== undefined && { status }),
            ...(contact_id !== undefined && { 'contact[id]': contact_id }),
            ...(contact_id !== undefined && { 'contact[objectName]': 'Contact' }),
            ...(invoice_number !== undefined && { invoiceNumber: invoice_number }),
            ...(start_date !== undefined && { startDate: start_date }),
            ...(end_date !== undefined && { endDate: end_date }),
          },
          { limit, offset },
        );

        const result = await ctx.client.getList<SevDeskInvoice>('Invoice', params);
        const invoices = result.objects.map(formatInvoice);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, invoices },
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

  // ── get-invoice ────────────────────────────────────────────────
  server.registerTool(
    'get-invoice',
    {
      title: 'Get Invoice',
      description: 'Get a single invoice by ID with full details including all positions.',
      inputSchema: z.object({
        id: z.string().describe('The invoice ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const invoice = await ctx.client.getSingle<SevDeskInvoice>(`Invoice/${id}`);

        // Also fetch positions
        const positions = await ctx.client.getList<Record<string, unknown>>('InvoicePos', {
          'invoice[id]': id,
          'invoice[objectName]': 'Invoice',
          limit: 100,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { invoice, positions: positions.objects },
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

  // ── create-invoice ─────────────────────────────────────────────
  server.registerTool(
    'create-invoice',
    {
      title: 'Create Invoice',
      description:
        'Create a new invoice in SevDesk via the Factory endpoint. ' +
        'Requires at least one position (line item). ' +
        'Common taxType values: "default" (with tax), "eu" (EU reverse charge), "noteu" (non-EU), "custom" (custom tax). ' +
        'Common unity IDs: 1=Piece, 9=Hour, 11=Flat rate. ' +
        'invoiceType: "RE" for standard invoice, "WKR" for recurring.',
      inputSchema: z.object({
        contact_id: z.number().describe('Customer contact ID'),
        invoice_date: z
          .string()
          .describe('Invoice date (YYYY-MM-DD format, e.g. "2025-01-15")'),
        header: z.string().optional().describe('Invoice title/header'),
        head_text: z.string().optional().describe('Text above the positions'),
        foot_text: z.string().optional().describe('Text below the positions'),
        time_to_pay: z.number().optional().describe('Payment term in days (default: 14)'),
        delivery_date: z.string().optional().describe('Delivery date (YYYY-MM-DD)'),
        tax_rate: z.number().describe('Tax rate percentage (e.g. 19 for 19%)'),
        tax_text: z
          .string()
          .optional()
          .describe('Tax text (default: "Umsatzsteuer 19%")'),
        tax_type: z
          .string()
          .optional()
          .describe('Tax type: "default", "eu", "noteu", "custom" (default: "default")'),
        currency: z.string().optional().describe('Currency code (default: "EUR")'),
        invoice_type: z
          .string()
          .optional()
          .describe('Invoice type: "RE"=standard, "WKR"=recurring (default: "RE")'),
        show_net: z.boolean().optional().describe('Show net prices (default: true)'),
        status: z
          .number()
          .optional()
          .describe('Initial status: 100=Draft, 200=Open (default: 100)'),
        positions: z
          .array(
            z.object({
              name: z.string().describe('Position name/description'),
              quantity: z.number().describe('Quantity'),
              price: z.number().describe('Net price per unit'),
              unity_id: z
                .number()
                .optional()
                .describe('Unity ID: 1=Piece, 9=Hour, 11=Flat rate (default: 1)'),
              tax_rate: z.number().describe('Tax rate for this position (e.g. 19)'),
              text: z.string().optional().describe('Additional text for this position'),
              discount: z.number().optional().describe('Discount percentage'),
            }),
          )
          .min(1)
          .describe('Invoice line items (at least one required)'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const body = {
          invoice: {
            objectName: 'Invoice' as const,
            contact: { id: args.contact_id, objectName: 'Contact' as const },
            invoiceDate: args.invoice_date,
            header: args.header,
            headText: args.head_text,
            footText: args.foot_text,
            timeToPay: args.time_to_pay ?? 14,
            deliveryDate: args.delivery_date,
            taxRate: args.tax_rate,
            taxText: args.tax_text ?? `Umsatzsteuer ${args.tax_rate}%`,
            taxType: args.tax_type ?? 'default',
            currency: args.currency ?? 'EUR',
            invoiceType: args.invoice_type ?? 'RE',
            showNet: args.show_net ?? true,
            status: args.status ?? 100,
            mapAll: true as const,
          },
          invoicePosSave: args.positions.map((pos) => ({
            objectName: 'InvoicePos' as const,
            name: pos.name,
            quantity: pos.quantity,
            price: pos.price,
            unity: { id: pos.unity_id ?? 1, objectName: 'Unity' as const },
            taxRate: pos.tax_rate,
            text: pos.text,
            discount: pos.discount,
            mapAll: true as const,
          })),
          invoicePosDelete: null,
          discountSave: [],
          discountDelete: null,
        };

        const invoice = await ctx.client.post<SevDeskInvoice>(
          'Invoice/Factory/saveInvoice',
          body,
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: `Invoice created successfully:\n${JSON.stringify(formatInvoice(invoice), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── send-invoice-email ─────────────────────────────────────────
  server.registerTool(
    'send-invoice-email',
    {
      title: 'Send Invoice via Email',
      description:
        'Send an invoice to the customer via email. ' +
        'The invoice must be in status Open (200) or higher.',
      inputSchema: z.object({
        id: z.string().describe('The invoice ID to send'),
        email: z.string().email().describe('Recipient email address'),
        subject: z.string().describe('Email subject line'),
        text: z.string().describe('Email body text'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ id, email, subject, text }) => {
      try {
        await ctx.client.post(`Invoice/${id}/sendViaEmail`, {
          toEmail: email,
          subject,
          text,
        });

        return {
          content: [
            { type: 'text' as const, text: `Invoice ${id} sent to ${email} successfully.` },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── get-invoice-pdf ────────────────────────────────────────────
  server.registerTool(
    'get-invoice-pdf',
    {
      title: 'Get Invoice PDF',
      description:
        'Get the download URL for an invoice PDF. ' +
        'First renders the PDF, then returns the URL to download it.',
      inputSchema: z.object({
        id: z.string().describe('The invoice ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        // Trigger PDF rendering
        await ctx.client.getSingle<unknown>(`Invoice/${id}/getPdf`);

        const pdfUrl = `https://my.sevdesk.de/api/v1/Invoice/${id}/getPdf`;

        return {
          content: [
            {
              type: 'text' as const,
              text: `Invoice PDF is ready. The PDF can be accessed via the SevDesk API:\nGET ${pdfUrl}\n(Requires Authorization header with your API key)`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── book-invoice ───────────────────────────────────────────────
  server.registerTool(
    'book-invoice',
    {
      title: 'Book Invoice Payment',
      description:
        'Book a payment amount for an invoice. ' +
        'This marks the invoice (or part of it) as paid. ' +
        'The check account (bank account) and date are required.',
      inputSchema: z.object({
        id: z.string().describe('The invoice ID'),
        amount: z.number().describe('Amount to book (use full gross amount to mark as fully paid)'),
        date: z.string().describe('Payment date (YYYY-MM-DD)'),
        check_account_id: z.string().describe('Bank account ID to book the payment to'),
        check_account_transaction_id: z
          .string()
          .optional()
          .describe('Link to existing bank transaction (optional)'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ id, amount, date, check_account_id, check_account_transaction_id }) => {
      try {
        const body: Record<string, unknown> = {
          amount,
          date,
          type: 'N',
          checkAccount: { id: check_account_id, objectName: 'CheckAccount' },
        };

        if (check_account_transaction_id) {
          body['checkAccountTransaction'] = {
            id: check_account_transaction_id,
            objectName: 'CheckAccountTransaction',
          };
        }

        await ctx.client.put(`Invoice/${id}/bookAmount`, body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Payment of ${amount} booked for invoice ${id} on ${date}.`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── cancel-invoice ─────────────────────────────────────────────
  server.registerTool(
    'cancel-invoice',
    {
      title: 'Cancel Invoice',
      description:
        'Cancel (stornieren) an invoice. This creates a cancellation invoice ' +
        'and marks the original as cancelled. This action is irreversible.',
      inputSchema: z.object({
        id: z.string().describe('The invoice ID to cancel'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const result = await ctx.client.post<SevDeskInvoice>(
          `Invoice/${id}/cancelInvoice`,
          {},
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: `Invoice ${id} cancelled. Cancellation invoice created:\n${JSON.stringify(formatInvoice(result), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── reset-invoice-to-draft ────────────────────────────────────
  server.registerTool(
    'reset-invoice-to-draft',
    {
      title: 'Reset Invoice to Draft',
      description:
        'Reset an invoice back to Draft status (100). ' +
        'Only works for invoices in Open status (200) that have not been sent or booked.',
      inputSchema: z.object({
        id: z.string().describe('The invoice ID to reset'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        await ctx.client.put(`Invoice/${id}/resetToDraft`, {});
        return {
          content: [{ type: 'text' as const, text: `Invoice ${id} reset to Draft status.` }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── reset-invoice-to-open ─────────────────────────────────────
  server.registerTool(
    'reset-invoice-to-open',
    {
      title: 'Reset Invoice to Open',
      description:
        'Reset an invoice back to Open/Unpaid status (200). ' +
        'Useful if a paid invoice needs to be reopened.',
      inputSchema: z.object({
        id: z.string().describe('The invoice ID to reset'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        await ctx.client.put(`Invoice/${id}/resetToOpen`, {});
        return {
          content: [{ type: 'text' as const, text: `Invoice ${id} reset to Open status.` }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── mark-invoice-as-sent ──────────────────────────────────────
  server.registerTool(
    'mark-invoice-as-sent',
    {
      title: 'Mark Invoice as Sent',
      description:
        'Mark an invoice as sent without actually sending it via email. ' +
        'Changes status from Draft (100) to Open (200). ' +
        'sendType: "VPR"=printed, "VP"=email, "VPDF"=PDF.',
      inputSchema: z.object({
        id: z.string().describe('The invoice ID'),
        send_type: z
          .enum(['VPR', 'VP', 'VPDF'])
          .optional()
          .describe('How it was sent: VPR=printed, VP=email, VPDF=PDF (default: VPR)'),
        send_draft: z
          .boolean()
          .optional()
          .describe('Also send as draft (default: false)'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id, send_type, send_draft }) => {
      try {
        await ctx.client.put(`Invoice/${id}/sendBy`, {
          sendType: send_type ?? 'VPR',
          sendDraft: send_draft ?? false,
        });
        return {
          content: [{ type: 'text' as const, text: `Invoice ${id} marked as sent.` }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── get-next-invoice-number ───────────────────────────────────
  server.registerTool(
    'get-next-invoice-number',
    {
      title: 'Get Next Invoice Number',
      description:
        'Get the next available invoice number. ' +
        'Useful before creating an invoice to preview or customize the number.',
      inputSchema: z.object({
        invoice_type: z
          .enum(['RE', 'WKR', 'SR', 'MA', 'TR', 'ER'])
          .optional()
          .describe('Invoice type: RE=standard, WKR=recurring, SR=cancellation (default: RE)'),
        use_next_number: z
          .boolean()
          .optional()
          .describe('Reserve the number (default: false)'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ invoice_type, use_next_number }) => {
      try {
        const result = await ctx.client.getSingle<string>('Invoice/Factory/getNextInvoiceNumber', {
          invoiceType: invoice_type ?? 'RE',
          useNextNumber: use_next_number ?? false,
        });
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ nextInvoiceNumber: result }, null, 2),
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function formatInvoice(
  inv: SevDeskInvoice,
): Record<string, string | number | null | undefined> {
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    contact: inv.contact?.id ?? null,
    invoiceDate: inv.invoiceDate,
    status: inv.status,
    statusLabel: invoiceStatusLabel(inv.status),
    currency: inv.currency,
    sumNet: inv.sumNet,
    sumGross: inv.sumGross,
    sumTax: inv.sumTax,
    paidAmount: inv.paidAmount,
    sendDate: inv.sendDate,
    payDate: inv.payDate,
  };
}

function invoiceStatusLabel(status: string): string {
  switch (status) {
    case '100':
      return 'Draft';
    case '200':
      return 'Open';
    case '1000':
      return 'Paid';
    default:
      return `Unknown (${status})`;
  }
}

