import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ServerContext } from '../server.js';
import { registerContactTools } from './contacts.js';
import { registerContactAddressTools } from './contact-addresses.js';
import { registerCommunicationWayTools } from './communication-ways.js';
import { registerInvoiceTools } from './invoices.js';
import { registerVoucherTools } from './vouchers.js';
import { registerCheckAccountTools } from './check-accounts.js';
import { registerReceiptGuidanceTools } from './receipt-guidance.js';
import { registerCreditNoteTools } from './credit-notes.js';
import { registerOrderTools } from './orders.js';
import { registerTagTools } from './tags.js';
import { registerPartTools } from './parts.js';
import { registerExportTools } from './exports.js';
import { registerReportTools } from './reports.js';

export function registerAllTools(server: McpServer, ctx: ServerContext): void {
  registerContactTools(server, ctx);
  registerContactAddressTools(server, ctx);
  registerCommunicationWayTools(server, ctx);
  registerInvoiceTools(server, ctx);
  registerVoucherTools(server, ctx);
  registerCheckAccountTools(server, ctx);
  registerReceiptGuidanceTools(server, ctx);
  registerCreditNoteTools(server, ctx);
  registerOrderTools(server, ctx);
  registerTagTools(server, ctx);
  registerPartTools(server, ctx);
  registerExportTools(server, ctx);
  registerReportTools(server, ctx);

  ctx.logger.info('All tools registered');
}
