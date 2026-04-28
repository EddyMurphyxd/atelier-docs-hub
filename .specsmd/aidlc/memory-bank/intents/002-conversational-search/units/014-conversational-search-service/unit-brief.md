---
unit: 014-conversational-search-service
intent: 002-conversational-search
phase: inception
status: planned
created: 2026-04-24T00:00:00Z
updated: 2026-04-24T00:00:00Z
---

# Unit Brief: Conversational Search Service

## Purpose

Provides the backend intelligence for conversational search: accepts natural language queries, uses Bedrock Claude to extract structured filters, executes a hybrid pg_trgm + pgvector search against the existing content index, enforces access control, and exposes results via both a REST endpoint and a new MCP tool.

## Scope

### In Scope
- `POST /api/search/conversational` — accepts query + session context, returns ranked results
- LLM (Bedrock Claude) query parsing: extract keywords, contentType, authorName, tags, dateRange
- Hybrid search: pg_trgm text relevance + pgvector cosine similarity, combined score ranking
- Access filtering: delegate to 003-access-service before returning results
- MCP tool `conversational_search` — registered on existing 006-mcp-server
- Fallback to plain pg_trgm search when Bedrock unavailable (timeout > 5s)
- Clarification response when LLM cannot parse query intent

### Out of Scope
- Embedding generation (owned by 005-search-service nightly job)
- Frontend rendering (owned by 015-conversational-search-ui)
- Server-side session persistence (client-side only at MVP)
- Access management rules (owned by 003-access-service)

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-2 | LLM query understanding via Bedrock Claude | Must |
| FR-3 | Hybrid result ranking (pg_trgm + pgvector) | Must |
| FR-4 | MCP `conversational_search` tool | Must |
| FR-6 | Access-filtered results via 003-access-service | Must |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| ConversationTurn | One exchange in the search session | query, extractedFilters, results[], timestamp |
| ExtractedFilters | Structured filters parsed by LLM | keywords, contentType, authorName, tags, dateRange |
| HybridSearchResult | Ranked content item | contentId, title, type, author, score, accessGranted |

### Key Operations
| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| parseQuery | Call Bedrock Claude to extract filters | query: string, sessionContext: ConversationTurn[] | ExtractedFilters \| clarification: string |
| hybridSearch | pg_trgm + pgvector combined query | ExtractedFilters, userId | HybridSearchResult[] |
| filterByAccess | Remove results user cannot access | results[], userId | HybridSearchResult[] |
| conversationalSearch | Orchestrates parse → search → filter | query, sessionContext, userId | results[], clarification?, summary |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 5 |
| Must Have | 5 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-conversational-search-endpoint | REST endpoint accepts NL query and returns results | Must | Planned |
| 002-llm-query-parsing | Bedrock Claude extracts structured filters from query | Must | Planned |
| 003-hybrid-search-ranking | pg_trgm + pgvector hybrid ranking | Must | Planned |
| 004-mcp-conversational-search-tool | `conversational_search` MCP tool registered and functional | Must | Planned |
| 005-llm-fallback | Graceful fallback to pg_trgm when Bedrock unavailable | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 001-auth-service | JWT validation for API requests |
| 003-access-service | Access-filtered result set |
| 005-search-service | pgvector embeddings (existing, read-only) |
| 006-mcp-server | MCP tool host infrastructure |

### Depended By
| Unit | Reason |
|------|--------|
| 015-conversational-search-ui | Consumes `/api/search/conversational` |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| AWS Bedrock (Claude) | NL query parsing | Medium — latency + cost; fallback mitigates |
| AWS RDS + pgvector | Hybrid search execution | Low — existing infrastructure |

---

## Technical Context

### Suggested Technology
- Hono route handler: `POST /api/search/conversational`
- AWS Bedrock SDK `@aws-sdk/client-bedrock-runtime` — Converse API for structured extraction
- Prisma `$queryRaw` for hybrid pg_trgm + pgvector SQL
- Domain-driven layering: `domain/search/`, `application/search/`, `infrastructure/bedrock/`, `infrastructure/search/`
- Prompt: system prompt defines extraction schema; user content = query + context (no injection surface)

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| AWS Bedrock (Claude) | LLM inference | AWS SDK Converse API |
| RDS pgvector | Vector similarity | Prisma $queryRaw |
| 003-access-service | Access check | Internal function call |
| 006-mcp-server | Tool registration | MCP tool definition |

### Data Storage
| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| No new persistent storage | — | — | Session context is client-side only |

---

## Constraints

- Must not modify existing 005-search-service endpoints (additive only)
- Bedrock Claude calls must pass query as user content, never in system prompt (injection prevention)
- Fallback to pg_trgm must activate within 5s Bedrock timeout
- pgvector embeddings are read-only from this service (nightly job owns writes)

---

## Success Criteria

### Functional
- [ ] `POST /api/search/conversational` returns ranked results for natural language queries
- [ ] Bedrock Claude extracts at least 5 filter types from free-form input
- [ ] Results contain no items the user cannot access
- [ ] MCP tool `conversational_search` works via HTTP and stdio transports
- [ ] Fallback to pg_trgm activates when Bedrock times out

### Non-Functional
- [ ] End-to-end p95 latency < 4s (LLM + search + access check)
- [ ] Access check overhead < 50ms

### Quality
- [ ] Code coverage > 50%
- [ ] All acceptance criteria met

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 014-conversational-search-service | ddd-construction-bolt | 001, 002, 003, 004, 005 | Full backend: domain model, API, LLM integration, MCP tool |
