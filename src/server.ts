import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Config, Logger } from './config.js';
import { createSevDeskClient } from './api/client.js';
import type { SevDeskClient } from './api/client.js';
import { registerAllTools } from './tools/index.js';
import { registerAllResources } from './resources/index.js';
import { registerAllPrompts } from './prompts/index.js';

const SERVER_NAME = 'sevdesk-mcp';
const SERVER_VERSION = '0.1.0';

/**
 * Context passed to all tool/resource/prompt registration functions.
 * This is how tools access the API client and logger without globals.
 */
export interface ServerContext {
  readonly client: SevDeskClient;
  readonly logger: Logger;
}

export function createServer(config: Config, logger: Logger): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    {
      capabilities: {
        logging: {},
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
        prompts: { listChanged: false },
      },
      instructions: [
        'This server provides access to SevDesk accounting data.',
        'Use the available tools to manage invoices, contacts, vouchers, and bank accounts.',
        'All monetary values are in the currency configured in the SevDesk account (typically EUR).',
        'List tools support pagination via limit/offset parameters.',
      ].join(' '),
    },
  );

  const client = createSevDeskClient({
    apiKey: config.sevdeskApiKey,
    baseUrl: config.sevdeskBaseUrl,
    logger,
  });

  const ctx: ServerContext = { client, logger };

  registerAllTools(server, ctx);
  registerAllResources(server, ctx);
  registerAllPrompts(server, ctx);

  logger.info(`${SERVER_NAME} v${SERVER_VERSION} initialized`);

  return server;
}
