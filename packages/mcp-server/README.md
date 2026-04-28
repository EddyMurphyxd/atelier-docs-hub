# @ai-content/mcp-server

MCP server that exposes AI Content Platform capabilities as MCP tools.

- **Prod**: `StreamableHTTPServerTransport` over HTTP. External clients (CoPilot, ChatGPT Enterprise, Claude Desktop remote) connect via `POST /mcp`.
- **Dev / Claude Desktop**: `StdioServerTransport` — the MCP client spawns this process directly.

The server is a thin adapter: it authenticates callers by API key, exchanges the key for a short-lived JWT against the Hono backend, and proxies every tool call over HTTP. No DB access.

## Tools

| Tool | Description |
|------|-------------|
| `search_content` | Full-text search over published content (trigram-ranked) |
| `list_content` | Paginated browse with optional `tag` / `kind` filters |
| `get_content` | Fetch a single content item by id |
| `publish_content` | Mark an uploaded draft as published |
| `update_metadata` | Patch title / description / tags on an owned item |

`get_comments` / `add_comment` are intentionally absent — interaction-service (bolt 004) is deprioritized; tools will be added in a follow-up bolt when it lands.

## Env

| Var | Default | Notes |
|-----|---------|-------|
| `MCP_TRANSPORT` | `stdio` (dev) / `http` (NODE_ENV=production) | `http` or `stdio` |
| `MCP_PORT` | `3001` | HTTP transport only |
| `API_BASE_URL` | `http://localhost:3000` | Hono backend root |
| `API_KEY` | — | stdio transport only; the key this process authenticates with |
| `MCP_MAX_BODY_BYTES` | `1048576` (1 MB) | HTTP request body cap |
| `MCP_RATE_LIMIT_CAPACITY` | `60` | Token bucket capacity, per API key |
| `MCP_RATE_LIMIT_REFILL_PER_SECOND` | `1` | Token bucket refill rate |

## HTTP transport

```
POST /mcp           # MCP JSON-RPC messages (stateless)
GET  /health        # { "status": "ok" }
```

Clients MUST send `X-API-Key: <key>`. The server rate-limits per key (token bucket). Requests exceeding the body cap return `413`. Over-limit requests return `429`.

TLS and CORS are handled upstream (ALB / CloudFront). This process speaks plain HTTP.

## Claude Desktop config

`~/Library/Application Support/Claude/claude_desktop_config.json` (macOS):

```json
{
  "mcpServers": {
    "ai-content-platform": {
      "command": "npx",
      "args": ["-y", "@ai-content/mcp-server"],
      "env": {
        "MCP_TRANSPORT": "stdio",
        "API_BASE_URL": "http://localhost:3000",
        "API_KEY": "acp_YOUR_KEY_HERE"
      }
    }
  }
}
```

Obtain an API key by hitting `POST /api/v1/auth/api-keys` on the backend with a valid JWT. The raw key is returned **once** at creation; it cannot be retrieved later.

## Local dev

```
pnpm --filter @ai-content/mcp-server dev
```

Run against a live backend:

```
API_KEY=acp_... API_BASE_URL=http://localhost:3000 \
  pnpm --filter @ai-content/mcp-server dev
```

## Build

```
pnpm --filter @ai-content/mcp-server build
```
