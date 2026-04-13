import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskOrder } from '../api/types/order.js';
import type { SevDeskInvoice } from '../api/types/invoice.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerOrderTools(server: McpServer, ctx: ServerContext): void {
  // ── list-orders ───────────────────────────────────────────────
  server.registerTool(
    'list-orders',
    {
      title: 'List Orders',
      description:
        'List orders/offers (Aufträge/Angebote) from SevDesk. ' +
        'orderType: "AN"=Offer (Angebot), "AB"=Order Confirmation (Auftragsbestätigung), "LI"=Delivery Note (Lieferschein). ' +
        'Status: 100=Draft, 200=Delivered, 500=Accepted, 1000=Calculated.',
      inputSchema: z.object({
        status: z
          .enum(['100', '200', '500', '750', '1000'])
          .optional()
          .describe('Filter by status'),
        order_type: z
          .enum(['AN', 'AB', 'LI'])
          .optional()
          .describe('Filter by type: AN=Offer, AB=Order Confirmation, LI=Delivery Note'),
        contact_id: z.string().optional().describe('Filter by contact ID'),
        start_date: z.string().optional().describe('Filter from date (YYYY-MM-DD)'),
        end_date: z.string().optional().describe('Filter until date (YYYY-MM-DD)'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ status, order_type, contact_id, start_date, end_date, limit, offset }) => {
      try {
        const params = withPagination(
          {
            ...(status !== undefined && { status }),
            ...(order_type !== undefined && { orderType: order_type }),
            ...(contact_id !== undefined && { 'contact[id]': contact_id }),
            ...(contact_id !== undefined && { 'contact[objectName]': 'Contact' }),
            ...(start_date !== undefined && { startDate: start_date }),
            ...(end_date !== undefined && { endDate: end_date }),
          },
          { limit, offset },
        );

        const result = await ctx.client.getList<SevDeskOrder>('Order', params);
        const orders = result.objects.map(formatOrder);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, orders },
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

  // ── get-order ─────────────────────────────────────────────────
  server.registerTool(
    'get-order',
    {
      title: 'Get Order',
      description: 'Get a single order/offer by ID with full details including all positions.',
      inputSchema: z.object({
        id: z.string().describe('The order ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const order = await ctx.client.getSingle<SevDeskOrder>(`Order/${id}`);
        const positions = await ctx.client.getList<Record<string, unknown>>('OrderPos', {
          'order[id]': id,
          'order[objectName]': 'Order',
          limit: 100,
        });

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ order, positions: positions.objects }, null, 2),
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── create-order ──────────────────────────────────────────────
  server.registerTool(
    'create-order',
    {
      title: 'Create Order/Offer',
      description:
        'Create a new order or offer via the Factory endpoint. ' +
        'orderType: "AN"=Offer (Angebot), "AB"=Order Confirmation. ' +
        'Works like create-invoice with positions.',
      inputSchema: z.object({
        contact_id: z.number().describe('Customer contact ID'),
        order_date: z.string().describe('Order date (YYYY-MM-DD)'),
        order_type: z
          .enum(['AN', 'AB', 'LI'])
          .optional()
          .describe('Type: AN=Offer, AB=Order Confirmation, LI=Delivery Note (default: AN)'),
        header: z.string().optional().describe('Order title/header'),
        head_text: z.string().optional().describe('Text above positions'),
        foot_text: z.string().optional().describe('Text below positions'),
        delivery_date: z.string().optional().describe('Delivery date (YYYY-MM-DD)'),
        tax_rate: z.number().describe('Tax rate percentage'),
        tax_text: z.string().optional().describe('Tax text'),
        tax_type: z.string().optional().describe('Tax type (default: "default")'),
        currency: z.string().optional().describe('Currency code (default: "EUR")'),
        status: z.number().optional().describe('Status: 100=Draft (default: 100)'),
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
          .describe('Order line items'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const body = {
          order: {
            objectName: 'Order' as const,
            contact: { id: args.contact_id, objectName: 'Contact' as const },
            orderDate: args.order_date,
            orderType: args.order_type ?? 'AN',
            header: args.header,
            headText: args.head_text,
            footText: args.foot_text,
            deliveryDate: args.delivery_date,
            taxRate: args.tax_rate,
            taxText: args.tax_text ?? `Umsatzsteuer ${args.tax_rate}%`,
            taxType: args.tax_type ?? 'default',
            currency: args.currency ?? 'EUR',
            status: args.status ?? 100,
            showNet: true,
            mapAll: true as const,
            version: '1',
          },
          orderPosSave: args.positions.map((pos) => ({
            objectName: 'OrderPos' as const,
            name: pos.name,
            quantity: pos.quantity,
            price: pos.price,
            unity: { id: pos.unity_id ?? 1, objectName: 'Unity' as const },
            taxRate: pos.tax_rate,
            text: pos.text,
            mapAll: true as const,
          })),
          orderPosDelete: null,
          discountSave: [],
          discountDelete: null,
        };

        const order = await ctx.client.post<SevDeskOrder>('Order/Factory/saveOrder', body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Order created successfully:\n${JSON.stringify(formatOrder(order), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── send-order-email ──────────────────────────────────────────
  server.registerTool(
    'send-order-email',
    {
      title: 'Send Order via Email',
      description: 'Send an order/offer to the customer via email.',
      inputSchema: z.object({
        id: z.string().describe('The order ID to send'),
        email: z.string().email().describe('Recipient email address'),
        subject: z.string().describe('Email subject line'),
        text: z.string().describe('Email body text'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ id, email, subject, text }) => {
      try {
        await ctx.client.post(`Order/${id}/sendViaEmail`, {
          toEmail: email,
          subject,
          text,
        });
        return {
          content: [{ type: 'text' as const, text: `Order ${id} sent to ${email}.` }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── get-order-pdf ─────────────────────────────────────────────
  server.registerTool(
    'get-order-pdf',
    {
      title: 'Get Order PDF',
      description: 'Get the download URL for an order/offer PDF.',
      inputSchema: z.object({
        id: z.string().describe('The order ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        await ctx.client.getSingle<unknown>(`Order/${id}/getPdf`);
        const pdfUrl = `https://my.sevdesk.de/api/v1/Order/${id}/getPdf`;
        return {
          content: [
            {
              type: 'text' as const,
              text: `Order PDF is ready.\nGET ${pdfUrl}\n(Requires Authorization header)`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── create-invoice-from-order ─────────────────────────────────
  server.registerTool(
    'create-invoice-from-order',
    {
      title: 'Create Invoice from Order',
      description:
        'Convert an order/offer into an invoice. ' +
        'Creates a new invoice based on the order data and positions.',
      inputSchema: z.object({
        order_id: z.string().describe('The order ID to convert to an invoice'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ order_id }) => {
      try {
        const invoice = await ctx.client.post<SevDeskInvoice>(
          'Invoice/Factory/createInvoiceFromOrder',
          { order: { id: order_id, objectName: 'Order' } },
        );

        return {
          content: [
            {
              type: 'text' as const,
              text: `Invoice created from order ${order_id}:\n${JSON.stringify(invoice, null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function formatOrder(
  o: SevDeskOrder,
): Record<string, string | number | null | undefined> {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    contact: o.contact?.id ?? null,
    orderDate: o.orderDate,
    orderType: o.orderType,
    status: o.status,
    statusLabel: orderStatusLabel(o.status),
    currency: o.currency,
    sumNet: o.sumNet,
    sumGross: o.sumGross,
    sumTax: o.sumTax,
    sendDate: o.sendDate,
    deliveryDate: o.deliveryDate,
  };
}

function orderStatusLabel(status: string): string {
  switch (status) {
    case '100':
      return 'Draft';
    case '200':
      return 'Delivered';
    case '500':
      return 'Accepted';
    case '750':
      return 'Partially Calculated';
    case '1000':
      return 'Calculated';
    default:
      return `Unknown (${status})`;
  }
}
