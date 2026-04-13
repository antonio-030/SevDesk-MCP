import { ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskContact } from '../api/types/contact.js';

export function registerContactResources(server: McpServer, ctx: ServerContext): void {
  // ── sevdesk://contacts/{contactId} ────────────────────────────
  server.registerResource(
    'contact-detail',
    new ResourceTemplate('sevdesk://contacts/{contactId}', { list: undefined }),
    {
      description:
        'Full contact details including embedded addresses and communication ways. ' +
        'Provides a complete view of a customer/supplier.',
      mimeType: 'application/json',
    },
    async (uri, { contactId }) => {
      const id = String(contactId);
      const contact = await ctx.client.getSingle<SevDeskContact>(`Contact/${id}`, {
        embed: 'addresses,communicationWays',
      });

      return {
        contents: [
          {
            uri: uri.href,
            text: JSON.stringify(contact, null, 2),
          },
        ],
      };
    },
  );

  // ── sevdesk://contacts/categories ─────────────────────────────
  server.registerResource(
    'contact-categories',
    'sevdesk://contacts/categories',
    {
      description:
        'Static mapping of SevDesk contact category IDs to labels. ' +
        'Use these IDs when creating or filtering contacts.',
      mimeType: 'application/json',
    },
    async () => {
      return {
        contents: [
          {
            uri: 'sevdesk://contacts/categories',
            text: JSON.stringify(
              {
                categories: [
                  { id: 2, name: 'Supplier (Lieferant)' },
                  { id: 3, name: 'Customer (Kunde)' },
                  { id: 4, name: 'Partner' },
                  { id: 28, name: 'Prospect (Interessent)' },
                ],
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );
}
