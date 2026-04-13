import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import { registerAccountResources } from './accounts.js';
import { registerContactResources } from './contacts.js';

export function registerAllResources(server: McpServer, ctx: ServerContext): void {
  registerAccountResources(server, ctx);
  registerContactResources(server, ctx);

  ctx.logger.info('All resources registered');
}
