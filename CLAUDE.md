# SevDesk MCP Server

> MCP (Model Context Protocol) Server for the SevDesk accounting API.
> Provides AI models (Claude, GPT, etc.) with structured access to SevDesk data and operations.

---

## Project Overview

- **What:** A Docker-containerized MCP server that wraps the SevDesk REST API
- **Why:** Enable AI assistants to read, create, and manage accounting data (invoices, contacts, vouchers, etc.) via standardized MCP tools
- **Transport:** stdio (primary, for Claude Desktop/Code) + Streamable HTTP (optional, for remote access)
- **Language:** TypeScript (strict mode)
- **Runtime:** Node.js 22 LTS
- **Container:** Docker (Alpine-based)

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    MCP Server                        │
│                                                      │
│  ┌──────────┐   ┌──────────┐   ┌──────────────────┐│
│  │  Tools    │   │ Resources│   │    Prompts       ││
│  │ (actions) │   │ (reads)  │   │  (templates)     ││
│  └────┬─────┘   └────┬─────┘   └────────┬─────────┘│
│       │              │                    │          │
│       └──────────┬───┘────────────────────┘          │
│                  │                                    │
│          ┌───────▼────────┐                          │
│          │ SevDesk Client │  (HTTP client layer)     │
│          └───────┬────────┘                          │
│                  │                                    │
└──────────────────┼──────────────────────────────────┘
                   │ HTTPS
         ┌─────────▼─────────┐
         │ my.sevdesk.de     │
         │ /api/v1           │
         └───────────────────┘
```

### Layer Responsibilities

| Layer | Responsibility | Rules |
|-------|---------------|-------|
| **Tools** (`src/tools/`) | MCP tool definitions, input validation, response formatting | No direct HTTP calls. Uses services only. One file per domain. |
| **Resources** (`src/resources/`) | MCP resource definitions for read-only data | Exposes data as URIs. No mutations. |
| **API Client** (`src/api/client.ts`) | HTTP communication with SevDesk API | Single source of truth for all API calls. Handles auth, pagination, errors. |
| **API Types** (`src/api/types/`) | TypeScript types mirroring SevDesk API responses | Generated/derived from OpenAPI spec. No business logic. |
| **Config** (`src/config.ts`) | Environment variable loading and validation | Fail fast on missing required config. |

### MCP Primitives Usage

- **Tools** = Actions that modify state (create invoice, update contact, book amount)
- **Resources** = Read-only data access (get invoice list, contact details)
- **Prompts** = Pre-built prompt templates for common workflows (e.g., "summarize monthly invoices")

---

## SevDesk API Reference

- **Base URL:** `https://my.sevdesk.de/api/v1`
- **Auth:** API key via `Authorization` header (no Bearer prefix)
- **Response format:** `{ "objects": [...] }` wrapper
- **Pagination:** `limit` (1-1000), `offset`, `countAll=true`
- **Embedding:** `?embed=<resourceName>` to inline nested resources
- **Versioning:** `X-Version` header for per-resource versioning
- **OpenAPI Spec:** `https://api.sevdesk.de/openapi.yaml`

### Priority API Domains (MVP)

1. **Contacts** — CRUD for customers/suppliers
2. **Invoices** — Create, read, send, book, PDF generation
3. **Vouchers** — Expense management, receipt upload
4. **CheckAccount** — Bank account balances and transactions

### Later Phases

5. Orders, CreditNotes, Parts (inventory)
6. Exports (DATEV CSV/XML, reports)
7. Tags, Layouts, Templates

---

## Tech Stack & Versions

| Dependency | Version | Purpose |
|-----------|---------|---------|
| `@modelcontextprotocol/sdk` | `^1.29.0` | MCP server framework (stable) |
| `zod` | `^3.25` | Input/output schema validation |
| `typescript` | `^5.7` | Language |
| `node` | `22-alpine` | Runtime (Docker base image) |
| `vitest` | `^3.x` | Testing framework |
| `tsx` | `^4.x` | Dev runner (ts execution without build) |
| `eslint` | `^9.x` | Linting (flat config) |
| `prettier` | `^3.x` | Formatting |

---

## Directory Structure

```
sevdesk-mcp/
├── src/
│   ├── index.ts                 # Entry point — bootstraps server + transport
│   ├── server.ts                # McpServer instance creation + tool/resource registration
│   ├── config.ts                # Env vars loading, validation, typed config export
│   ├── api/
│   │   ├── client.ts            # SevDesk HTTP client (fetch-based, no axios)
│   │   ├── pagination.ts        # Pagination helper for list endpoints
│   │   └── types/               # TypeScript interfaces per API domain
│   │       ├── contact.ts
│   │       ├── invoice.ts
│   │       ├── voucher.ts
│   │       └── common.ts        # Shared types (SevDeskResponse, ModelReference, etc.)
│   ├── tools/
│   │   ├── index.ts             # Registers all tools on the server
│   │   ├── contacts.ts          # Contact CRUD tools
│   │   ├── invoices.ts          # Invoice tools
│   │   └── vouchers.ts         # Voucher tools
│   ├── resources/
│   │   ├── index.ts             # Registers all resources on the server
│   │   └── accounts.ts         # Bank account resources
│   └── prompts/
│       ├── index.ts             # Registers all prompts on the server
│       └── reports.ts           # Report/summary prompt templates
├── tests/
│   ├── unit/                    # Unit tests (mocked API)
│   │   ├── tools/
│   │   └── api/
│   └── integration/             # Integration tests (real API, gated by env var)
│       └── api/
├── Dockerfile                   # Multi-stage build: build → runtime
├── docker-compose.yml           # Dev convenience with env vars
├── package.json
├── tsconfig.json
├── .eslintrc.js                 # ESLint flat config
├── .prettierrc                  # Prettier config
├── .env.example                 # Template for required env vars
├── .gitignore
└── CLAUDE.md                    # This file
```

---

## Coding Standards

### TypeScript

- **Strict mode:** Always (`"strict": true` in tsconfig)
- **No `any`:** Use `unknown` + type narrowing instead. Zero tolerance for `any`.
- **Explicit return types** on all exported functions
- **Prefer `interface` over `type`** for object shapes (better error messages, extendable)
- **Use `const` assertions** where applicable
- **No enums:** Use `as const` objects or union types instead
- **No classes** unless required by a library (prefer functions + closures)
- **No default exports:** Always named exports

### Naming Conventions

| Element | Convention | Example |
|---------|-----------|---------|
| Files | `kebab-case.ts` | `check-account.ts` |
| Variables, functions | `camelCase` | `getInvoiceById` |
| Types, interfaces | `PascalCase` | `SevDeskInvoice` |
| Constants | `UPPER_SNAKE_CASE` | `DEFAULT_PAGE_LIMIT` |
| Tool names (MCP) | `kebab-case` | `create-invoice` |
| Env vars | `UPPER_SNAKE_CASE` | `SEVDESK_API_KEY` |

### Error Handling

- **API Client:** Throw typed errors (`SevDeskApiError`) with status code, message, and endpoint
- **MCP Tools:** Catch errors and return `{ isError: true, content: [{ type: "text", text: "..." }] }` — never throw from a tool handler
- **Config:** Fail fast — throw on startup if required env vars are missing
- **No silent failures:** Every catch block must log or return the error

### MCP Tool Design Rules

- **One tool = one action.** Don't create "god tools" that do everything
- **Descriptive names:** `list-invoices`, `create-contact`, `get-invoice-pdf`
- **Rich descriptions:** Every tool must have a clear description explaining what it does, when to use it, and what it returns
- **Zod schemas:** All inputs validated with Zod. Provide `.describe()` on every field
- **Annotations:** Set `readOnlyHint`, `idempotentHint`, `destructiveHint` accurately
- **Pagination-aware:** List tools must accept `limit` and `offset` parameters
- **Consistent response format:** Always return structured text that the LLM can parse

### API Client Rules

- **Use native `fetch`:** No axios or other HTTP libraries (Node 22 has stable fetch)
- **Single client instance:** Created once in `config.ts`, passed via dependency injection
- **Base URL + Auth centralized:** Never construct full URLs or set auth headers in tool files
- **Request logging:** Log method + endpoint + status code via `console.error` (stderr for stdio servers)
- **Timeout:** 30s default per request
- **Retry:** Max 1 retry on 5xx errors with 1s delay. No retry on 4xx.

---

## Testing Strategy

### Unit Tests (`tests/unit/`)
- Mock the SevDesk API client
- Test tool input validation (Zod schemas)
- Test response formatting
- Test error handling paths
- Run with: `npm test`

### Integration Tests (`tests/integration/`)
- Hit the real SevDesk API (requires `SEVDESK_API_KEY`)
- Gated by env var: `RUN_INTEGRATION_TESTS=true`
- Only read operations in CI — no creates/deletes against real data
- Run with: `npm run test:integration`

### Test Conventions
- Test files mirror source: `src/tools/contacts.ts` → `tests/unit/tools/contacts.test.ts`
- Use `describe`/`it` blocks with descriptive names
- One assertion per test preferred
- No test helpers that hide logic — keep tests readable

---

## Docker

### Build
```bash
docker build -t sevdesk-mcp .
```

### Run (stdio mode)
```bash
docker run -i --rm \
  -e SEVDESK_API_KEY=your_key_here \
  sevdesk-mcp
```

### Claude Desktop Configuration
```json
{
  "mcpServers": {
    "sevdesk": {
      "command": "docker",
      "args": ["run", "-i", "--rm", "-e", "SEVDESK_API_KEY=your_key_here", "sevdesk-mcp"]
    }
  }
}
```

---

## Git Conventions

- **Branch naming:** `feature/<name>`, `fix/<name>`, `chore/<name>`
- **Commits:** Conventional Commits format: `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`
- **No force pushes to master**
- **Small, focused commits** — one logical change per commit

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `SEVDESK_API_KEY` | Yes | SevDesk API token (32-char hex) |
| `LOG_LEVEL` | No | `debug`, `info`, `warn`, `error` (default: `info`) |
| `SEVDESK_BASE_URL` | No | Override API base URL (default: `https://my.sevdesk.de/api/v1`) |
| `RUN_INTEGRATION_TESTS` | No | Set to `true` to enable integration tests |

---

## Development Workflow

1. **Setup:** `npm install`
2. **Dev run:** `npm run dev` (runs via tsx with hot reload)
3. **Build:** `npm run build` (compiles to `build/`)
4. **Test:** `npm test` (unit tests only)
5. **Lint:** `npm run lint`
6. **Format:** `npm run format`
7. **Docker build:** `docker build -t sevdesk-mcp .`

---

## Implementation Order (Roadmap)

### Phase 1 — Foundation
- [x] Project rules (CLAUDE.md)
- [ ] Project scaffolding (package.json, tsconfig, Docker)
- [ ] Config module with env var validation
- [ ] SevDesk API client (fetch-based)
- [ ] Error types

### Phase 2 — Core Tools (MVP)
- [ ] Contact tools (list, get, create, update, delete)
- [ ] Invoice tools (list, get, create, send, get-pdf, book)
- [ ] Voucher tools (list, get, create, upload-file)
- [ ] CheckAccount resources (list, balance)

### Phase 3 — Polish
- [ ] Prompt templates for common workflows
- [ ] Comprehensive error messages with SevDesk-specific hints
- [ ] Unit test coverage > 80%
- [ ] Integration test suite

### Phase 4 — Extended
- [ ] Order tools
- [ ] CreditNote tools
- [ ] Export tools (DATEV, CSV)
- [ ] Tag management
- [ ] Streamable HTTP transport option
