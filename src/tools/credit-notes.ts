import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskCreditNote } from '../api/types/credit-note.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerCreditNoteTools(server: McpServer, ctx: ServerContext): void {
  // ── list-credit-notes ─────────────────────────────────────────
  server.registerTool(
    'list-credit-notes',
    {
      title: 'List Credit Notes',
      description:
        'List credit notes (Gutschriften) from SevDesk. ' +
        'Status codes: 100=Draft, 200=Open, 1000=Paid.',
      inputSchema: z.object({
        status: z
          .enum(['100', '200', '1000'])
          .optional()
          .describe('Filter by status: 100=Draft, 200=Open, 1000=Paid'),
        contact_id: z.string().optional().describe('Filter by contact ID'),
        start_date: z.string().optional().describe('Filter from date (YYYY-MM-DD)'),
        end_date: z.string().optional().describe('Filter until date (YYYY-MM-DD)'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ status, contact_id, start_date, end_date, limit, offset }) => {
      try {
        const params = withPagination(
          {
            ...(status !== undefined && { status }),
            ...(contact_id !== undefined && { 'contact[id]': contact_id }),
            ...(contact_id !== undefined && { 'contact[objectName]': 'Contact' }),
            ...(start_date !== undefined && { startDate: start_date }),
            ...(end_date !== undefined && { endDate: end_date }),
          },
          { limit, offset },
        );

        const result = await ctx.client.getList<SevDeskCreditNote>('CreditNote', params);
        const creditNotes = result.objects.map(formatCreditNote);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, creditNotes },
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

  // ── get-credit-note ───────────────────────────────────────────
  server.registerTool(
    'get-credit-note',
    {
      title: 'Get Credit Note',
      description: 'Get a single credit note by ID with full details including all positions.',
      inputSchema: z.object({
        id: z.string().describe('The credit note ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const creditNote = await ctx.client.getSingle<SevDeskCreditNote>(`CreditNote/${id}`);
        const positions = await ctx.client.getList<Record<string, unknown>>('CreditNotePos', {
          'creditNote[id]': id,
          'creditNote[objectName]': 'CreditNote',
          limit: 100,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ creditNote, positions: positions.objects }, null, 2),
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── create-credit-note ────────────────────────────────────────
  server.registerTool(
    'create-credit-note',
    {
      title: 'Create Credit Note',
      description:
        'Create a new credit note (Gutschrift) via the Factory endpoint. ' +
        'Requires at least one position. Works like create-invoice but for refunds/corrections.',
      inputSchema: z.object({
        contact_id: z.number().describe('Customer contact ID'),
        credit_note_date: z.string().describe('Credit note date (YYYY-MM-DD)'),
        header: z.string().optional().describe('Credit note title/header'),
        head_text: z.string().optional().describe('Text above the positions'),
        foot_text: z.string().optional().describe('Text below the positions'),
        tax_rate: z.number().describe('Tax rate percentage (e.g. 19)'),
        tax_text: z.string().optional().describe('Tax text'),
        tax_type: z.string().optional().describe('Tax type: "default", "eu", "noteu" (default: "default")'),
        currency: z.string().optional().describe('Currency code (default: "EUR")'),
        status: z.number().optional().describe('Status: 100=Draft, 200=Open (default: 100)'),
        positions: z
          .array(
            z.object({
              name: z.string().describe('Position name/description'),
              quantity: z.number().describe('Quantity'),
              price: z.number().describe('Net price per unit'),
              unity_id: z.number().optional().describe('Unity ID: 1=Piece, 9=Hour (default: 1)'),
              tax_rate: z.number().describe('Tax rate for this position'),
              text: z.string().optional().describe('Additional text'),
            }),
          )
          .min(1)
          .describe('Credit note line items'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const body = {
          creditNote: {
            objectName: 'CreditNote' as const,
            contact: { id: args.contact_id, objectName: 'Contact' as const },
            creditNoteDate: args.credit_note_date,
            header: args.header,
            headText: args.head_text,
            footText: args.foot_text,
            taxRate: args.tax_rate,
            taxText: args.tax_text ?? `Umsatzsteuer ${args.tax_rate}%`,
            taxType: args.tax_type ?? 'default',
            currency: args.currency ?? 'EUR',
            status: args.status ?? 100,
            showNet: true,
            mapAll: true as const,
          },
          creditNotePosSave: args.positions.map((pos) => ({
            objectName: 'CreditNotePos' as const,
            name: pos.name,
            quantity: pos.quantity,
            price: pos.price,
            unity: { id: pos.unity_id ?? 1, objectName: 'Unity' as const },
            taxRate: pos.tax_rate,
            text: pos.text,
            mapAll: true as const,
          })),
          creditNotePosDelete: null,
          discountSave: [],
          discountDelete: null,
        };

        const creditNote = await ctx.client.post<SevDeskCreditNote>(
          'CreditNote/Factory/saveCreditNote',
          body,
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: `Credit note created successfully:\n${JSON.stringify(formatCreditNote(creditNote), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── send-credit-note-email ────────────────────────────────────
  server.registerTool(
    'send-credit-note-email',
    {
      title: 'Send Credit Note via Email',
      description: 'Send a credit note to the customer via email.',
      inputSchema: z.object({
        id: z.string().describe('The credit note ID to send'),
        email: z.string().email().describe('Recipient email address'),
        subject: z.string().describe('Email subject line'),
        text: z.string().describe('Email body text'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ id, email, subject, text }) => {
      try {
        await ctx.client.post(`CreditNote/${id}/sendViaEmail`, {
          toEmail: email,
          subject,
          text,
        });
        return {
          content: [{ type: 'text' as const, text: `Credit note ${id} sent to ${email}.` }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── get-credit-note-pdf ───────────────────────────────────────
  server.registerTool(
    'get-credit-note-pdf',
    {
      title: 'Get Credit Note PDF',
      description: 'Get the download URL for a credit note PDF.',
      inputSchema: z.object({
        id: z.string().describe('The credit note ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        await ctx.client.getSingle<unknown>(`CreditNote/${id}/getPdf`);
        const pdfUrl = `https://my.sevdesk.de/api/v1/CreditNote/${id}/getPdf`;
        return {
          content: [
            {
              type: 'text' as const,
              text: `Credit note PDF is ready.\nGET ${pdfUrl}\n(Requires Authorization header)`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── book-credit-note ──────────────────────────────────────────
  server.registerTool(
    'book-credit-note',
    {
      title: 'Book Credit Note Payment',
      description: 'Book a payment amount for a credit note.',
      inputSchema: z.object({
        id: z.string().describe('The credit note ID'),
        amount: z.number().describe('Amount to book'),
        date: z.string().describe('Payment date (YYYY-MM-DD)'),
        check_account_id: z.string().describe('Bank account ID'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ id, amount, date, check_account_id }) => {
      try {
        await ctx.client.put(`CreditNote/${id}/bookAmount`, {
          amount,
          date,
          type: 'N',
          checkAccount: { id: check_account_id, objectName: 'CheckAccount' },
        });
        return {
          content: [
            { type: 'text' as const, text: `Payment of ${amount} booked for credit note ${id} on ${date}.` },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── cancel-credit-note ────────────────────────────────────────
  server.registerTool(
    'cancel-credit-note',
    {
      title: 'Cancel Credit Note',
      description: 'Cancel a credit note. This is irreversible.',
      inputSchema: z.object({
        id: z.string().describe('The credit note ID to cancel'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const result = await ctx.client.post<SevDeskCreditNote>(
          `CreditNote/${id}/cancelCreditNote`,
          {},
        );
        return {
          content: [
            {
              type: 'text' as const,
              text: `Credit note ${id} cancelled.\n${JSON.stringify(formatCreditNote(result), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function formatCreditNote(
  cn: SevDeskCreditNote,
): Record<string, string | number | null | undefined> {
  return {
    id: cn.id,
    creditNoteNumber: cn.creditNoteNumber,
    contact: cn.contact?.id ?? null,
    creditNoteDate: cn.creditNoteDate,
    status: cn.status,
    statusLabel: creditNoteStatusLabel(cn.status),
    currency: cn.currency,
    sumNet: cn.sumNet,
    sumGross: cn.sumGross,
    sumTax: cn.sumTax,
    paidAmount: cn.paidAmount,
    sendDate: cn.sendDate,
  };
}

function creditNoteStatusLabel(status: string): string {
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
