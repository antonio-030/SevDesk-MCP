import { z } from 'zod';

const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

const configSchema = z.object({
  sevdeskApiKey: z
    .string()
    .min(1, 'SEVDESK_API_KEY must not be empty')
    .describe('SevDesk API token (32-char hex)'),
  sevdeskBaseUrl: z
    .string()
    .url()
    .default('https://my.sevdesk.de/api/v1')
    .describe('SevDesk API base URL'),
  logLevel: z.enum(LOG_LEVELS).default('info').describe('Logging verbosity'),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(): Config {
  const result = configSchema.safeParse({
    sevdeskApiKey: process.env['SEVDESK_API_KEY'],
    sevdeskBaseUrl: process.env['SEVDESK_BASE_URL'] || undefined,
    logLevel: process.env['LOG_LEVEL'] || undefined,
  });

  if (!result.success) {
    const errors = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Configuration invalid:\n${errors}`);
  }

  return result.data;
}

export type LogLevel = (typeof LOG_LEVELS)[number];

const LOG_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export function createLogger(minLevel: LogLevel): Logger {
  const minPriority = LOG_PRIORITY[minLevel];

  return {
    debug: (msg: string, data?: unknown) => {
      if (minPriority <= LOG_PRIORITY.debug) console.error(`[DEBUG] ${msg}`, data ?? '');
    },
    info: (msg: string, data?: unknown) => {
      if (minPriority <= LOG_PRIORITY.info) console.error(`[INFO] ${msg}`, data ?? '');
    },
    warn: (msg: string, data?: unknown) => {
      if (minPriority <= LOG_PRIORITY.warn) console.error(`[WARN] ${msg}`, data ?? '');
    },
    error: (msg: string, data?: unknown) => {
      if (minPriority <= LOG_PRIORITY.error) console.error(`[ERROR] ${msg}`, data ?? '');
    },
  };
}

export interface Logger {
  debug: (msg: string, data?: unknown) => void;
  info: (msg: string, data?: unknown) => void;
  warn: (msg: string, data?: unknown) => void;
  error: (msg: string, data?: unknown) => void;
}
