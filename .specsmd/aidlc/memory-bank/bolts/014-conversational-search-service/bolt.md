---
id: 014-conversational-search-service
unit: 014-conversational-search-service
intent: 002-conversational-search
type: ddd-construction-bolt
status: complete
stories:
  - 001-conversational-search-endpoint
  - 002-llm-query-parsing
  - 003-hybrid-search-ranking
  - 004-mcp-conversational-search-tool
  - 005-llm-fallback
created: 2026-04-24T00:00:00Z
started: 2026-04-24T00:00:00Z
completed: 2026-04-24T12:30:00Z
current_stage: complete
stages_completed:
  - name: domain-model
    completed: 2026-04-24T00:00:00Z
    artifact: ddd-01-domain-model.md
  - name: technical-design
    completed: 2026-04-24T01:00:00Z
    artifact: ddd-02-technical-design.md
  - name: adr-analysis
    completed: 2026-04-24T02:00:00Z
    artifact: none
  - name: implement
    completed: 2026-04-24T12:00:00Z
    artifact: 12 source files created and wired
  - name: test
    completed: 2026-04-24T12:30:00Z
    artifact: 12 unit tests passing (2 test files)

requires_bolts: []
enables_bolts: [015-conversational-search-ui]
requires_units: [001-auth-service, 003-access-service, 005-search-service, 006-mcp-server]
blocks: false

complexity:
  avg_complexity: 3
  avg_uncertainty: 2
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 014-conversational-search-service

## Overview

Full backend implementation of conversational search: domain modelling of the search session and filter extraction concepts, technical design of the hybrid search pipeline and Bedrock integration, implementation of the REST endpoint and MCP tool, and test coverage.

## Objective

Deliver a production-ready `POST /api/search/conversational` endpoint and `conversational_search` MCP tool that accepts natural language queries, parses them via Bedrock Claude, executes hybrid pg_trgm + pgvector search, enforces access control, and degrades gracefully when Bedrock is unavailable.

## Stories Included

- **001-conversational-search-endpoint**: REST endpoint contract and orchestration (Must)
- **002-llm-query-parsing**: Bedrock Claude query understanding and filter extraction (Must)
- **003-hybrid-search-ranking**: pg_trgm + pgvector hybrid ranked results (Must)
- **004-mcp-conversational-search-tool**: `conversational_search` MCP tool registration (Must)
- **005-llm-fallback**: Graceful degradation when Bedrock unavailable (Must)

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- [ ] **1. Domain Model**: Define ConversationTurn, ExtractedFilters, HybridSearchResult aggregates → `ddd-01-domain-model.md`
- [ ] **2. Technical Design**: Design API contract, Bedrock prompt schema, hybrid SQL query, MCP tool schema → `ddd-02-technical-design.md`
- [ ] **3. Implement**: Code domain layer, infrastructure (Bedrock, pgvector), Hono route, MCP tool registration
- [ ] **4. Test**: Integration tests for endpoint, unit tests for LLM parsing, fallback scenario tests → `ddd-03-test-report.md`

## Dependencies

### Requires
- **001-auth-service**: JWT validation middleware (complete)
- **003-access-service**: `checkAccess` function (complete)
- **005-search-service**: pgvector embeddings readable from `content_embeddings` table (complete)
- **006-mcp-server**: MCP tool host infrastructure (complete)

### Enables
- **015-conversational-search-ui**: UI bolt can start once this REST API is available

## Success Criteria

- [ ] `POST /api/search/conversational` returns ranked, access-filtered results
- [ ] Bedrock Claude extracts ≥ 5 filter types from free-form queries
- [ ] Hybrid score combines pg_trgm + pgvector (configurable weights)
- [ ] `conversational_search` MCP tool registered and callable via HTTP + stdio
- [ ] Fallback to pg_trgm activates within 5s Bedrock timeout
- [ ] End-to-end p95 latency < 4s
- [ ] Code coverage > 50%

## Notes

- Claude model for query parsing: configurable via `BEDROCK_SEARCH_MODEL` env var
- System prompt must define extraction schema; user query as `user` role only (no injection)
- Hybrid score weights (0.6/0.4) defined as named constants — easy to tune
