---
intent: 002-conversational-search
phase: inception
status: complete
created: 2026-04-24T00:00:00Z
updated: 2026-04-24T00:00:00Z
---

# Units: Conversational Search

## Requirement-to-Unit Mapping

- **FR-1**: Conversational Search UI Page → `015-conversational-search-ui`
- **FR-2**: LLM Query Understanding → `014-conversational-search-service`
- **FR-3**: Hybrid Result Ranking → `014-conversational-search-service`
- **FR-4**: MCP `conversational_search` Tool → `014-conversational-search-service`
- **FR-5**: Conversation History Panel → `015-conversational-search-ui`
- **FR-6**: Access-Filtered Results → `014-conversational-search-service`

---

## Units

### Unit 014: conversational-search-service (Backend)

- **Purpose**: LLM-powered query understanding, hybrid search execution, MCP tool, and access-filtered result delivery
- **Responsibility**: Parse natural language queries via Bedrock Claude, execute pg_trgm + pgvector hybrid search, filter by access, register new MCP tool
- **Assigned Requirements**: FR-2, FR-3, FR-4, FR-6
- **Dependencies**: 001-auth-service (JWT), 003-access-service (access check), 005-search-service (pgvector embeddings), 006-mcp-server (tool host)
- **Interface**: `POST /api/search/conversational` (REST) + `conversational_search` MCP tool
- **Unit Type**: backend
- **Default Bolt Type**: ddd-construction-bolt

### Unit 015: conversational-search-ui (Frontend)

- **Purpose**: Dedicated `/search` page with conversational input, result display, and session history panel
- **Responsibility**: Render chat-like search interface, maintain client-side session context, display ranked content cards
- **Assigned Requirements**: FR-1, FR-5
- **Dependencies**: 014-conversational-search-service (API), 007-ai-content-platform-ui (shared components/layout)
- **Interface**: Consumes `POST /api/search/conversational`
- **Unit Type**: frontend
- **Default Bolt Type**: simple-construction-bolt

---

## Dependency Graph

```
014-conversational-search-service ──► 015-conversational-search-ui
         │
         ▼
003-access-service (existing)
005-search-service vectors (existing)
006-mcp-server (existing, adds new tool)
```

---

## Execution Order

1. `014-conversational-search-service` — must complete first (provides API)
2. `015-conversational-search-ui` — depends on 014 API being available
