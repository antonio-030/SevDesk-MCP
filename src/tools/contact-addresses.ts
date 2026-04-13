import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskContactAddress } from '../api/types/contact-address.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerContactAddressTools(server: McpServer, ctx: ServerContext): void {
  // ── list-contact-addresses ────────────────────────────────────
  server.registerTool(
    'list-contact-addresses',
    {
      title: 'List Contact Addresses',
      description:
        'List addresses for a contact. Each contact can have multiple addresses ' +
        '(invoice, delivery, postal, pickup). ' +
        'Category IDs: 47=Invoice address, 48=Delivery address, 49=Postal address, 50=Pickup address.',
      inputSchema: z.object({
        contact_id: z.string().describe('The contact ID to list addresses for'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ contact_id, limit, offset }) => {
      try {
        const params = withPagination(
          {
            'contact[id]': contact_id,
            'contact[objectName]': 'Contact',
          },
          { limit, offset },
        );

        const result = await ctx.client.getList<SevDeskContactAddress>('ContactAddress', params);
        const addresses = result.objects.map(formatAddress);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, addresses },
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

  // ── get-contact-address ───────────────────────────────────────
  server.registerTool(
    'get-contact-address',
    {
      title: 'Get Contact Address',
      description: 'Get a single contact address by ID with full details.',
      inputSchema: z.object({
        id: z.string().describe('The contact address ID'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        const address = await ctx.client.getSingle<SevDeskContactAddress>(`ContactAddress/${id}`);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify(address, null, 2) }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── create-contact-address ────────────────────────────────────
  server.registerTool(
    'create-contact-address',
    {
      title: 'Create Contact Address',
      description:
        'Create a new address for a contact. ' +
        'Category IDs: 47=Invoice address, 48=Delivery address, 49=Postal address, 50=Pickup address. ' +
        'Country ID 1 = Germany (use StaticCountry IDs).',
      inputSchema: z.object({
        contact_id: z.string().describe('The contact ID to add the address to'),
        street: z.string().describe('Street name and house number'),
        zip: z.string().describe('ZIP / postal code'),
        city: z.string().describe('City name'),
        country_id: z.number().describe('Country ID (StaticCountry). 1=Germany, 2=Austria, 3=Switzerland'),
        category_id: z
          .number()
          .optional()
          .describe('Address category: 47=Invoice, 48=Delivery, 49=Postal, 50=Pickup'),
        name: z.string().optional().describe('Address name / label (e.g. "Hauptsitz")'),
        name2: z.string().optional().describe('Additional name line 2'),
        name3: z.string().optional().describe('Additional name line 3'),
        name4: z.string().optional().describe('Additional name line 4'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const body: Record<string, unknown> = {
          contact: { id: args.contact_id, objectName: 'Contact' },
          street: args.street,
          zip: args.zip,
          city: args.city,
          country: { id: args.country_id, objectName: 'StaticCountry' },
        };

        if (args.category_id !== undefined) {
          body['category'] = { id: args.category_id, objectName: 'Category' };
        }
        if (args.name !== undefined) body['name'] = args.name;
        if (args.name2 !== undefined) body['name2'] = args.name2;
        if (args.name3 !== undefined) body['name3'] = args.name3;
        if (args.name4 !== undefined) body['name4'] = args.name4;

        const address = await ctx.client.post<SevDeskContactAddress>('ContactAddress', body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Contact address created successfully:\n${JSON.stringify(formatAddress(address), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── update-contact-address ────────────────────────────────────
  server.registerTool(
    'update-contact-address',
    {
      title: 'Update Contact Address',
      description: 'Update an existing contact address. Only provided fields will be changed.',
      inputSchema: z.object({
        id: z.string().describe('The contact address ID to update'),
        street: z.string().optional().describe('Street name and house number'),
        zip: z.string().optional().describe('ZIP / postal code'),
        city: z.string().optional().describe('City name'),
        country_id: z.number().optional().describe('Country ID (StaticCountry)'),
        category_id: z.number().optional().describe('Address category ID'),
        name: z.string().optional().describe('Address name / label'),
        name2: z.string().optional().describe('Additional name line 2'),
        name3: z.string().optional().describe('Additional name line 3'),
        name4: z.string().optional().describe('Additional name line 4'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        if (fields.street !== undefined) body['street'] = fields.street;
        if (fields.zip !== undefined) body['zip'] = fields.zip;
        if (fields.city !== undefined) body['city'] = fields.city;
        if (fields.country_id !== undefined) {
          body['country'] = { id: fields.country_id, objectName: 'StaticCountry' };
        }
        if (fields.category_id !== undefined) {
          body['category'] = { id: fields.category_id, objectName: 'Category' };
        }
        if (fields.name !== undefined) body['name'] = fields.name;
        if (fields.name2 !== undefined) body['name2'] = fields.name2;
        if (fields.name3 !== undefined) body['name3'] = fields.name3;
        if (fields.name4 !== undefined) body['name4'] = fields.name4;

        const address = await ctx.client.put<SevDeskContactAddress>(`ContactAddress/${id}`, body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Contact address updated successfully:\n${JSON.stringify(formatAddress(address), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── delete-contact-address ────────────────────────────────────
  server.registerTool(
    'delete-contact-address',
    {
      title: 'Delete Contact Address',
      description: 'Delete a contact address. This is irreversible.',
      inputSchema: z.object({
        id: z.string().describe('The contact address ID to delete'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        await ctx.client.delete(`ContactAddress/${id}`);
        return {
          content: [{ type: 'text' as const, text: `Contact address ${id} deleted successfully.` }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function formatAddress(a: SevDeskContactAddress): Record<string, string | null> {
  return {
    id: a.id,
    contact: a.contact.id,
    street: a.street,
    zip: a.zip,
    city: a.city,
    country: a.country?.id ?? null,
    category: a.category?.id ?? null,
    name: a.name,
  };
}
