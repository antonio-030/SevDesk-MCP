import { ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import type { SevDeskCheckAccount, SevDeskCheckAccountTransaction } from '../api/types/check-account.js';

export function registerAccountResources(server: McpServer, ctx: ServerContext): void {
  // ── sevdesk://accounts ────────────────────────────────────────
  server.registerResource(
    'accounts',
    'sevdesk://accounts',
    {
      description: 'List of all configured bank accounts in SevDesk with name, type, currency, and status.',
      mimeType: 'application/json',
    },
    async () => {
      const result = await ctx.client.getList<SevDeskCheckAccount>('CheckAccount', {
        limit: 100,
        offset: 0,
      });

      return {
        contents: [
          {
            uri: 'sevdesk://accounts',
            text: JSON.stringify(result.objects, null, 2),
          },
        ],
      };
    },
  );

  // ── sevdesk://accounts/{accountId}/balance ────────────────────
  server.registerResource(
    'account-balance',
    new ResourceTemplate('sevdesk://accounts/{accountId}/balance', { list: undefined }),
    {
      description: 'Current balance for a specific bank account.',
      mimeType: 'application/json',
    },
    async (uri, { accountId }) => {
      const id = String(accountId);
      const balance = await ctx.client.getSingle<unknown>(`CheckAccount/${id}/getBalanceAtDate`);

      return {
        contents: [
          {
            uri: uri.href,
            text: JSON.stringify({ accountId: id, balance }, null, 2),
          },
        ],
      };
    },
  );

  // ── sevdesk://accounts/{accountId}/transactions ───────────────
  server.registerResource(
    'account-transactions',
    new ResourceTemplate('sevdesk://accounts/{accountId}/transactions', { list: undefined }),
    {
      description: 'Recent transactions for a specific bank account (last 50).',
      mimeType: 'application/json',
    },
    async (uri, { accountId }) => {
      const id = String(accountId);
      const result = await ctx.client.getList<SevDeskCheckAccountTransaction>(
        'CheckAccountTransaction',
        {
          'checkAccount[id]': id,
          'checkAccount[objectName]': 'CheckAccount',
          limit: 50,
          offset: 0,
          countAll: true,
        },
      );

      return {
        contents: [
          {
            uri: uri.href,
            text: JSON.stringify(
              { accountId: id, total: result.total ?? result.objects.length, transactions: result.objects },
              null,
              2,
            ),
          },
        ],
      };
    },
  );
}
