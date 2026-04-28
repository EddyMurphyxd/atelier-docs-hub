---
id: 004-mcp-conversational-search-tool
unit: 014-conversational-search-service
intent: 002-conversational-search
status: draft
priority: must
created: 2026-04-24T00:00:00Z
assigned_bolt: 014-conversational-search-service
implemented: false
---

# Story: 004-mcp-conversational-search-tool

## User Story

**As a** Claude Desktop user
**I want** to search the content platform using natural language through an MCP tool
**So that** I can find relevant content without switching to the web UI

## Acceptance Criteria

- [ ] **Given** MCP server starts, **When** tools are listed, **Then** `conversational_search` appears with correct JSON schema
- [ ] **Given** a valid API key, **When** `conversational_search` called with `{ query: "find ML papers" }`, **Then** tool returns `{ results: ContentSummary[], summary: string }`
- [ ] **Given** optional `sessionContext` provided, **When** tool called, **Then** prior turns are forwarded to the search service for refinement
- [ ] **Given** LLM returns a clarification, **When** tool responds, **Then** `clarification` field is populated for Claude Desktop to display
- [ ] **Given** API key owner has limited access, **When** tool called, **Then** results contain only content accessible to that user
- [ ] **Given** tool called via stdio transport, **When** MCP server is run locally, **Then** tool functions identically to HTTP transport

## Technical Notes

- Register tool on existing MCP server (006-mcp-server) — no new server process
- Tool implementation calls `POST /api/search/conversational` internally (same logic as UI)
- Input schema: `{ query: { type: "string", description: "Natural language search query" }, sessionContext: { type: "array", optional: true } }`
- Output schema: `{ results: ContentSummary[], clarification?: string, summary: string }`
- `summary` = one-sentence human-readable description of results (e.g., "Found 8 Python scripts from last week")
- API key → userId resolution via existing 006-mcp-server auth middleware

## Dependencies

### Requires
- 001-conversational-search-endpoint (delegates to REST endpoint)
- 006-mcp-server (tool host — existing)

### Enables
- None within this intent

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| No results found | Return empty results array, summary: "No matching content found" |
| Bedrock unavailable | Fallback results returned with summary noting plain-text search used |
| Invalid API key | MCP error response: unauthorized |

## Out of Scope

- Streaming tool responses
- Tool versioning/deprecation
