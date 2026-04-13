import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskCommunicationWay } from '../api/types/communication-way.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerCommunicationWayTools(server: McpServer, ctx: ServerContext): void {
  // ── list-communication-ways ───────────────────────────────────
  server.registerTool(
    'list-communication-ways',
    {
      title: 'List Communication Ways',
      description:
        'List communication ways (email, phone, website, etc.) for a contact. ' +
        'Types: EMAIL, PHONE, WEB, MOBILE, FAX. ' +
        'The "main" field indicates the primary entry (main="1").',
      inputSchema: z.object({
        contact_id: z.string().describe('The contact ID to list communication ways for'),
        type: z
          .enum(['EMAIL', 'PHONE', 'WEB', 'MOBILE', 'FAX'])
          .optional()
          .describe('Filter by type'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ contact_id, type, limit, offset }) => {
      try {
        const params = withPagination(
          {
            'contact[id]': contact_id,
            'contact[objectName]': 'Contact',
            ...(type !== undefined && { type }),
          },
          { limit, offset },
        );

        const result = await ctx.client.getList<SevDeskCommunicationWay>('CommunicationWay', params);
        const ways = result.objects.map(formatCommunicationWay);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, communicationWays: ways },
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

  // ── get-communication-way ─────────────────────────────────────
  server.registerTool(
    'get-communication-way',
    {
      title: 'Get Communication Way',
      description: 'Get a single communication way by ID with full details.',
      inputSchema: z.object({
        id: z.string().describe('The communication way ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const way = await ctx.client.getSingle<SevDeskCommunicationWay>(`CommunicationWay/${id}`);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(way, null, 2) }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── create-communication-way ──────────────────────────────────
  server.registerTool(
    'create-communication-way',
    {
      title: 'Create Communication Way',
      description:
        'Add a communication way (email, phone, etc.) to a contact. ' +
        'Types: EMAIL, PHONE, WEB, MOBILE, FAX. ' +
        'Key IDs define subcategory: 1=Work, 2=Private. ' +
        'Set main="1" to make this the primary entry for this type.',
      inputSchema: z.object({
        contact_id: z.string().describe('The contact ID to add this to'),
        type: z
          .enum(['EMAIL', 'PHONE', 'WEB', 'MOBILE', 'FAX'])
          .describe('Communication way type'),
        value: z.string().describe('The value (email address, phone number, URL, etc.)'),
        key_id: z
          .number()
          .optional()
          .describe('Subcategory key ID: 1=Work, 2=Private (default: 1)'),
        main: z
          .boolean()
          .optional()
          .describe('Set as primary entry for this type (default: false)'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const body = {
          contact: { id: args.contact_id, objectName: 'Contact' },
          type: args.type,
          value: args.value,
          key: { id: args.key_id ?? 1, objectName: 'CommunicationWayKey' },
          main: args.main ? '1' : '0',
        };

        const way = await ctx.client.post<SevDeskCommunicationWay>('CommunicationWay', body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Communication way created successfully:\n${JSON.stringify(formatCommunicationWay(way), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── update-communication-way ──────────────────────────────────
  server.registerTool(
    'update-communication-way',
    {
      title: 'Update Communication Way',
      description: 'Update an existing communication way. Only provided fields will be changed.',
      inputSchema: z.object({
        id: z.string().describe('The communication way ID to update'),
        type: z
          .enum(['EMAIL', 'PHONE', 'WEB', 'MOBILE', 'FAX'])
          .optional()
          .describe('Communication way type'),
        value: z.string().optional().describe('The value (email, phone, URL, etc.)'),
        key_id: z.number().optional().describe('Subcategory key ID'),
        main: z.boolean().optional().describe('Set as primary entry'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        if (fields.type !== undefined) body['type'] = fields.type;
        if (fields.value !== undefined) body['value'] = fields.value;
        if (fields.key_id !== undefined) {
          body['key'] = { id: fields.key_id, objectName: 'CommunicationWayKey' };
        }
        if (fields.main !== undefined) body['main'] = fields.main ? '1' : '0';

        const way = await ctx.client.put<SevDeskCommunicationWay>(`CommunicationWay/${id}`, body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Communication way updated successfully:\n${JSON.stringify(formatCommunicationWay(way), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── delete-communication-way ──────────────────────────────────
  server.registerTool(
    'delete-communication-way',
    {
      title: 'Delete Communication Way',
      description: 'Delete a communication way. This is irreversible.',
      inputSchema: z.object({
        id: z.string().describe('The communication way ID to delete'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        await ctx.client.delete(`CommunicationWay/${id}`);
        return {
          content: [{ type: 'text' as const, text: `Communication way ${id} deleted successfully.` }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function formatCommunicationWay(
  cw: SevDeskCommunicationWay,
): Record<string, string | null> {
  return {
    id: cw.id,
    contact: cw.contact.id,
    type: cw.type,
    value: cw.value,
    key: cw.key?.id ?? null,
    main: cw.main,
  };
}
