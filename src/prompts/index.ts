import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import { registerReportPrompts } from './reports.js';
import { registerWorkflowPrompts } from './workflows.js';

export function registerAllPrompts(server: McpServer, ctx: ServerContext): void {
  registerReportPrompts(server, ctx);
  registerWorkflowPrompts(server, ctx);

  ctx.logger.info('All prompts registered');
}
