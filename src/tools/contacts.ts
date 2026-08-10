import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskContact } from '../api/types/contact.js';
import { CONTACT_CATEGORIES } from '../api/types/contact.js';
import { withPagination } from '../api/pagination.js';
import { toolError } from './tool-error.js';

export function registerContactTools(server: McpServer, ctx: ServerContext): void {
  // ── list-contacts ──────────────────────────────────────────────
  server.registerTool(
    'list-contacts',
    {
      title: 'List Contacts',
      description:
        'List contacts (customers, suppliers, partners) from SevDesk. ' +
        'Supports filtering by depth (organizations vs persons), category, and search term. ' +
        'Returns paginated results.',
      inputSchema: z.object({
        depth: z
          .enum(['0', '1'])
          .optional()
          .describe('0 = organizations only, 1 = persons only. Omit for both.'),
        category_id: z
          .number()
          .optional()
          .describe(
            'Filter by category ID. Common: 2=Supplier, 3=Customer, 4=Partner, 28=Prospect',
          ),
        search: z
          .string()
          .optional()
          .describe('Search term to filter contacts by name'),
        limit: z.number().min(1).max(1000).optional().describe('Max results (default 100)'),
        offset: z.number().min(0).optional().describe('Skip N results for pagination'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ depth, category_id, search, limit, offset }) => {
      try {
        const params = withPagination(
          {
            ...(depth !== undefined && { depth }),
            ...(category_id !== undefined && { 'category[id]': category_id }),
            ...(category_id !== undefined && { 'category[objectName]': 'Category' }),
            ...(search !== undefined && { search }),
          },
          { limit, offset },
        );

        const result = await ctx.client.getList<SevDeskContact>('Contact', params);

        const contacts = result.objects.map(formatContact);

        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { total: result.total ?? result.objects.length, contacts },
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

  // ── get-contact ────────────────────────────────────────────────
  server.registerTool(
    'get-contact',
    {
      title: 'Get Contact',
      description:
        'Get a single contact by ID with full details. ' +
        'Use embed parameter to include related data like addresses and communication ways.',
      inputSchema: z.object({
        id: z.string().describe('The contact ID'),
        embed: z
          .array(z.string())
          .optional()
          .describe(
            'Related resources to embed, e.g. ["addresses", "communicationWays", "accountingContact"]',
          ),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id, embed }) => {
      try {
        const params = embed ? { embed: embed.join(',') } : {};
        const contact = await ctx.client.getSingle<SevDeskContact>(`Contact/${id}`, params);

        return {
          content: [{ type: 'text' as const, text: JSON.stringify(contact, null, 2) }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── create-contact ─────────────────────────────────────────────
  server.registerTool(
    'create-contact',
    {
      title: 'Create Contact',
      description:
        'Create a new contact in SevDesk. Set category to define the type: ' +
        '2=Supplier, 3=Customer, 4=Partner, 28=Prospect. ' +
        'For organizations set surename (company name). For persons set familyname + surename (first name).',
      inputSchema: z.object({
        category_id: z
          .number()
          .describe('Category: 2=Supplier, 3=Customer, 4=Partner, 28=Prospect'),
        surename: z
          .string()
          .describe('First name (for persons) or company name (for organizations)'),
        familyname: z.string().optional().describe('Last name (for persons)'),
        titel: z.string().optional().describe('Title (e.g. "Herr", "Frau")'),
        description: z.string().optional().describe('Internal note / description'),
        academic_title: z.string().optional().describe('Academic title (e.g. "Dr.", "Prof.")'),
        gender: z.string().optional().describe('"m" for male, "w" for female'),
        vat_number: z.string().optional().describe('VAT number (USt-IdNr.)'),
        tax_number: z.string().optional().describe('Tax number (Steuernummer)'),
        default_time_to_pay: z
          .number()
          .optional()
          .describe('Default payment term in days'),
        buyer_reference: z.string().optional().describe('Buyer reference (Leitweg-ID)'),
        government_agency: z.string().optional().describe('"1" if government agency'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const body = {
          category: {
            id: args.category_id,
            objectName: 'Category' as const,
          },
          surename: args.surename,
          familyname: args.familyname,
          titel: args.titel,
          description: args.description,
          academicTitle: args.academic_title,
          gender: args.gender,
          vatNumber: args.vat_number,
          taxNumber: args.tax_number,
          defaultTimeToPay: args.default_time_to_pay,
          buyerReference: args.buyer_reference,
          governmentAgency: args.government_agency,
        };

        const contact = await ctx.client.post<SevDeskContact>('Contact', body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Contact created successfully:\n${JSON.stringify(formatContact(contact), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── update-contact ─────────────────────────────────────────────
  server.registerTool(
    'update-contact',
    {
      title: 'Update Contact',
      description: 'Update an existing contact. Only provided fields will be changed.',
      inputSchema: z.object({
        id: z.string().describe('The contact ID to update'),
        surename: z.string().optional().describe('First name or company name'),
        familyname: z.string().optional().describe('Last name'),
        titel: z.string().optional().describe('Title'),
        description: z.string().optional().describe('Internal note'),
        academic_title: z.string().optional().describe('Academic title'),
        gender: z.string().optional().describe('"m" or "w"'),
        vat_number: z.string().optional().describe('VAT number'),
        tax_number: z.string().optional().describe('Tax number'),
        default_time_to_pay: z.number().optional().describe('Payment term in days'),
        category_id: z.number().optional().describe('Category ID'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        if (fields.surename !== undefined) body['surename'] = fields.surename;
        if (fields.familyname !== undefined) body['familyname'] = fields.familyname;
        if (fields.titel !== undefined) body['titel'] = fields.titel;
        if (fields.description !== undefined) body['description'] = fields.description;
        if (fields.academic_title !== undefined) body['academicTitle'] = fields.academic_title;
        if (fields.gender !== undefined) body['gender'] = fields.gender;
        if (fields.vat_number !== undefined) body['vatNumber'] = fields.vat_number;
        if (fields.tax_number !== undefined) body['taxNumber'] = fields.tax_number;
        if (fields.default_time_to_pay !== undefined)
          body['defaultTimeToPay'] = fields.default_time_to_pay;
        if (fields.category_id !== undefined)
          body['category'] = { id: fields.category_id, objectName: 'Category' };

        const contact = await ctx.client.put<SevDeskContact>(`Contact/${id}`, body);

        return {
          content: [
            {
              type: 'text' as const,
              text: `Contact updated successfully:\n${JSON.stringify(formatContact(contact), null, 2)}`,
            },
          ],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );

  // ── delete-contact ─────────────────────────────────────────────
  server.registerTool(
    'delete-contact',
    {
      title: 'Delete Contact',
      description:
        'Delete a contact from SevDesk. This is irreversible. ' +
        'The contact must not have any linked invoices or vouchers.',
      inputSchema: z.object({
        id: z.string().describe('The contact ID to delete'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        await ctx.client.delete(`Contact/${id}`);
        return {
          content: [{ type: 'text' as const, text: `Contact ${id} deleted successfully.` }],
        };
      } catch (error) {
        return toolError(error);
      }
    },
  );
}

function formatContact(
  c: SevDeskContact,
): Record<string, string | number | null | undefined> {
  return {
    id: c.id,
    name: c.name?.trim() || [c.surename, c.familyname].filter(Boolean).join(' '),
    customerNumber: c.customerNumber,
    category: c.category?.id ?? null,
    description: c.description,
    vatNumber: c.vatNumber,
    taxNumber: c.taxNumber,
    created: c.create,
    updated: c.update,
  };
}

