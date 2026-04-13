import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskPart } from '../api/types/part.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerPartTools(server: McpServer, ctx: ServerContext): void {
  // ── list-parts ────────────────────────────────────────────────
  server.registerTool(
    'list-parts',
    {
      title: 'List Parts',
      description:
        'List parts/products from the SevDesk product catalog. ' +
        'Parts can be referenced in invoice and order positions.',
      inputSchema: z.object({
        name: z.string().optional().describe('Filter by part name'),
        part_number: z.string().optional().describe('Filter by part number'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ name, part_number, limit, offset }) => {
      try {
        const params = withPagination(
          {
            ...(name !== undefined && { name }),
            ...(part_number !== undefined && { partNumber: part_number }),
          },
          { limit, offset },
        );
        const result = await ctx.client.getList<SevDeskPart>('Part', params);
        const parts = result.objects.map(formatPart);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, parts },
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

  // ── get-part ──────────────────────────────────────────────────
  server.registerTool(
    'get-part',
    {
      title: 'Get Part',
      description: 'Get a single part/product by ID with full details.',
      inputSchema: z.object({
        id: z.string().describe('The part ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const part = await ctx.client.getSingle<SevDeskPart>(`Part/${id}`);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(part, null, 2) }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── create-part ───────────────────────────────────────────────
  server.registerTool(
    'create-part',
    {
      title: 'Create Part',
      description:
        'Create a new part/product in the catalog. ' +
        'Parts can then be used as positions in invoices and orders.',
      inputSchema: z.object({
        name: z.string().describe('Part/product name'),
        part_number: z.string().optional().describe('Part/article number'),
        text: z.string().optional().describe('Description text'),
        price: z.number().optional().describe('Net price'),
        tax_rate: z.number().describe('Tax rate percentage (e.g. 19)'),
        unity_id: z.number().optional().describe('Unity ID: 1=Piece, 9=Hour (default: 1)'),
        stock: z.number().optional().describe('Initial stock quantity (default: 0)'),
        stock_enabled: z.boolean().optional().describe('Enable stock tracking (default: false)'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const body = {
          name: args.name,
          partNumber: args.part_number,
          text: args.text,
          price: args.price,
          taxRate: args.tax_rate,
          unity: { id: args.unity_id ?? 1, objectName: 'Unity' },
          stock: args.stock ?? 0,
          stockEnabled: args.stock_enabled ? '1' : '0',
        };

        const part = await ctx.client.post<SevDeskPart>('Part', body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Part created successfully:\n${JSON.stringify(formatPart(part), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── update-part ───────────────────────────────────────────────
  server.registerTool(
    'update-part',
    {
      title: 'Update Part',
      description: 'Update an existing part/product. Only provided fields will be changed.',
      inputSchema: z.object({
        id: z.string().describe('The part ID to update'),
        name: z.string().optional().describe('Part name'),
        part_number: z.string().optional().describe('Part number'),
        text: z.string().optional().describe('Description'),
        price: z.number().optional().describe('Net price'),
        tax_rate: z.number().optional().describe('Tax rate'),
        unity_id: z.number().optional().describe('Unity ID'),
        stock: z.number().optional().describe('Stock quantity'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        if (fields.name !== undefined) body['name'] = fields.name;
        if (fields.part_number !== undefined) body['partNumber'] = fields.part_number;
        if (fields.text !== undefined) body['text'] = fields.text;
        if (fields.price !== undefined) body['price'] = fields.price;
        if (fields.tax_rate !== undefined) body['taxRate'] = fields.tax_rate;
        if (fields.unity_id !== undefined) {
          body['unity'] = { id: fields.unity_id, objectName: 'Unity' };
        }
        if (fields.stock !== undefined) body['stock'] = fields.stock;

        const part = await ctx.client.put<SevDeskPart>(`Part/${id}`, body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Part updated successfully:\n${JSON.stringify(formatPart(part), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function formatPart(p: SevDeskPart): Record<string, string | null> {
  return {
    id: p.id,
    name: p.name,
    partNumber: p.partNumber,
    text: p.text,
    price: p.price,
    priceNet: p.priceNet,
    priceGross: p.priceGross,
    taxRate: p.taxRate,
    stock: p.stock,
    status: p.status,
  };
}
