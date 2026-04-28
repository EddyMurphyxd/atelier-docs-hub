---
intent: 002-conversational-search
phase: inception
status: complete
created: 2026-04-24T00:00:00Z
updated: 2026-04-24T00:00:00Z
---

# System Context: Conversational Search

## Actors

- **Platform User** (Human): Authenticated internal user who queries content via the `/search` page using natural language
- **Admin** (Human): Same as Platform User for search; no special search privileges
- **Claude Desktop User** (Human via MCP): Uses `conversational_search` MCP tool from Claude Desktop or other MCP clients
- **AWS EventBridge** (System): Nightly trigger for embedding job (owned by 005-search-service; consumed by this intent)

## External Systems

| System | Direction | Data Exchanged | Protocol |
|--------|-----------|----------------|----------|
| AWS Bedrock (Claude) | Outbound | Natural language query → structured filter extraction | AWS SDK (Converse API) |
| AWS Bedrock (Titan Embed V2) | None (existing) | Embeddings already generated nightly by 005-search-service | — |
| AWS RDS + pgvector | Outbound | Hybrid search queries (pg_trgm + cosine similarity) | Prisma / SQL |
| 003-access-service | Inbound | Access check for results filtering | Internal REST |
| 006-mcp-server | Inbound | `conversational_search` tool registration and dispatch | MCP protocol |
| 007/015-search-ui | Inbound | `/api/search/conversational` REST endpoint | REST/JSON |

## Data Flows

### Inbound
- User natural language query string (from UI form or MCP tool input)
- Optional session context array (prior conversation turns, client-side)
- JWT (UI) or API key (MCP) for identity/access resolution

### Outbound
- Ranked content results (ContentSummary[]) filtered to accessible items
- Optional clarification string when LLM cannot parse query intent
- Human-readable summary sentence (MCP response)

## Context Diagram

```mermaid
C4Context
    title System Context - 002-conversational-search

    Person(user, "Platform User", "Internal user searching content via natural language")
    Person(mcpUser, "Claude Desktop User", "MCP client invoking conversational_search tool")

    System(searchSvc, "Conversational Search Service", "LLM query parsing + hybrid search backend (014)")
    System(searchUI, "Conversational Search UI", "Dedicated /search page with conversation panel (015)")

    System_Ext(bedrock, "AWS Bedrock (Claude)", "LLM query understanding and structured filter extraction")
    System_Ext(rds, "AWS RDS + pgvector", "pg_trgm + vector similarity hybrid search")
    System_Ext(accessSvc, "003-access-service", "Access-filtered result set")
    System_Ext(mcpServer, "006-mcp-server", "MCP tool host (HTTP + stdio transports)")

    Rel(user, searchUI, "Types natural language query", "HTTPS")
    Rel(mcpUser, mcpServer, "Invokes conversational_search tool", "MCP")
    Rel(searchUI, searchSvc, "POST /api/search/conversational", "REST/JSON")
    Rel(mcpServer, searchSvc, "Dispatches tool call", "Internal")
    Rel(searchSvc, bedrock, "Extract structured filters from query", "AWS SDK")
    Rel(searchSvc, rds, "Hybrid search (pg_trgm + pgvector)", "Prisma SQL")
    Rel(searchSvc, accessSvc, "Filter results to accessible content", "Internal REST")
```

## Integration Boundaries

| Boundary | Owner | Contract |
|----------|-------|---------|
| `/api/search/conversational` | 014-conversational-search-service | REST POST, JWT auth |
| `conversational_search` MCP tool | 006-mcp-server (new tool registration) | MCP schema |
| Access check | 003-access-service | Existing `checkAccess(userId, contentId[])` |
| pgvector cosine queries | 005-search-service vectors | Reuse existing embeddings via `$queryRaw` |
