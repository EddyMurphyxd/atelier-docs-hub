---
unit: 006-mcp-server
intent: 001-ai-content-platform
phase: inception
status: complete
unit_type: backend
default_bolt_type: simple-construction-bolt
created: 2026-04-20T00:00:00Z
updated: 2026-04-20T00:00:00Z
---

# Unit Brief: MCP Server

## Purpose

Standalone MCP server enabling LLMs to publish, search, and manage AI-generated content artifacts through natural conversation. Independently runnable; consumed by Claude Desktop, CoPilot, ChatGPT Enterprise, and other MCP clients.

## Scope

### In Scope
- MCP tools: `publish_content`, `search_content`, `get_content`, `list_content`, `get_comments`, `add_comment`, `update_metadata`
- API key auth scoped to user identity
- HTTP transport in prod (Fargate); stdio transport for local dev / Claude Desktop
- Delegates all business logic to backend API via HTTP — no direct DB access
- `search_content` returns related suggestions (from 005-search-service)

### Out of Scope
- Direct database access (all operations via backend API)
- UI / browser interaction
- MCP resources and prompts (future bolt)
- Write operations beyond publish/comment/update (delete, share management → future)

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-8 | MCP tools for publish, search, manage; API key auth; HTTP + stdio transport | Must |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| MCPTool | Registered MCP tool definition | name, description, inputSchema, handler |
| APIKey | User-scoped API key for MCP auth | id, userId, key (hashed), createdAt, lastUsedAt |

### Key Operations
| Operation | MCP Tool | Delegates To |
|-----------|----------|-------------|
| Publish content | publish_content | POST /api/v1/content |
| Search content | search_content | GET /api/v1/search |
| Get content | get_content | GET /api/v1/content/:id |
| List content | list_content | GET /api/v1/content |
| Get comments | get_comments | GET /api/v1/content/:id/comments |
| Add comment | add_comment | POST /api/v1/content/:id/comments |
| Update metadata | update_metadata | PATCH /api/v1/content/:id |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 4 |
| Must Have | 4 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-mcp-tool-registration | All 7 MCP tools registered with correct schemas | Must | Planned |
| 002-mcp-api-key-auth | API key validated and resolved to user identity | Must | Planned |
| 003-mcp-http-transport | MCP server runs as HTTP service (prod/Fargate) | Must | Planned |
| 004-mcp-stdio-transport | MCP server runs via stdio (dev/Claude Desktop) | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 001-auth-service | API key → userId resolution |
| 002-content-service | publish_content, get_content, update_metadata |
| 004-interaction-service | get_comments, add_comment |
| 005-search-service | search_content with related suggestions |

### Depended By
| Unit | Reason |
|------|--------|
| None | Terminal unit (consumed by external MCP hosts) |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| @modelcontextprotocol/sdk | MCP protocol implementation | Low |
| Backend API (Hono) | All business logic delegation | Low |

---

## Technical Context

### Suggested Technology
- `@modelcontextprotocol/sdk` TypeScript SDK
- HTTP transport: `StreamableHTTPServerTransport` (prod)
- stdio transport: `StdioServerTransport` (dev/Claude Desktop)
- Transport selected via `MCP_TRANSPORT=http|stdio` env var
- API key stored hashed in RDS; resolved to userId on each request

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| Backend API | HTTP client | REST/JSON |
| MCP Host | MCP protocol | HTTP (prod) / stdio (dev) |

### Data Storage
| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| API keys | PostgreSQL (via backend) | ~500 keys | Until revoked |

---

## Constraints

- No direct DB access — all operations via backend API HTTP calls
- stdio transport mandatory for Claude Desktop compatibility
- Lambda in dev (zero idle cost); Fargate in prod (no cold starts)
- API key must be hashed at rest (never stored plaintext)

---

## Success Criteria

### Functional
- [ ] All 7 tools callable from Claude Desktop via stdio
- [ ] All 7 tools callable from CoPilot/ChatGPT via HTTP
- [ ] Unauthorized API key returns error
- [ ] publish_content creates content via backend API

### Non-Functional
- [ ] MCP tool response < 1s (excluding network to backend)

### Quality
- [ ] Code coverage > 50%

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 006-mcp-server | simple-construction-bolt | 001, 002, 003, 004 | Full MCP server implementation |
