import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskTag } from '../api/types/tag.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerTagTools(server: McpServer, ctx: ServerContext): void {
  // ── list-tags ─────────────────────────────────────────────────
  server.registerTool(
    'list-tags',
    {
      title: 'List Tags',
      description:
        'List all tags available in SevDesk. Tags can be assigned to contacts, invoices, vouchers, etc.',
      inputSchema: z.object({
        name: z.string().optional().describe('Filter by tag name'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ name, limit, offset }) => {
      try {
        const params = withPagination(
          { ...(name !== undefined && { name }) },
          { limit, offset },
        );
        const result = await ctx.client.getList<SevDeskTag>('Tag', params);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, tags: result.objects },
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

  // ── create-tag ────────────────────────────────────────────────
  server.registerTool(
    'create-tag',
    {
      title: 'Create Tag',
      description: 'Create a new tag in SevDesk.',
      inputSchema: z.object({
        name: z.string().describe('Tag name'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ name }) => {
      try {
        const tag = await ctx.client.post<SevDeskTag>('Tag/Factory/create', {
          name,
          objectName: 'Tag',
        });
        return {
          content: [
            { type: 'text' as const, text: `Tag created: ${JSON.stringify(tag, null, 2)}` },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── assign-tag ────────────────────────────────────────────────
  server.registerTool(
    'assign-tag',
    {
      title: 'Assign Tag to Object',
      description:
        'Assign a tag to any SevDesk object (Contact, Invoice, Voucher, Order, CreditNote, etc.). ' +
        'Specify the object type and ID.',
      inputSchema: z.object({
        tag_id: z.string().describe('The tag ID to assign'),
        object_id: z.string().describe('The ID of the object to tag'),
        object_name: z
          .enum(['Contact', 'Invoice', 'Voucher', 'Order', 'CreditNote', 'CheckAccount'])
          .describe('The type of object to tag'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ tag_id, object_id, object_name }) => {
      try {
        await ctx.client.post('TagRelation', {
          tag: { id: tag_id, objectName: 'Tag' },
          object: { id: object_id, objectName: object_name },
        });
        return {
          content: [
            {
              type: 'text' as const,
              text: `Tag ${tag_id} assigned to ${object_name} ${object_id}.`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}
