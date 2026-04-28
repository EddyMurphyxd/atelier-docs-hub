---
id: 001-conversational-search-endpoint
unit: 014-conversational-search-service
intent: 002-conversational-search
status: draft
priority: must
created: 2026-04-24T00:00:00Z
assigned_bolt: 014-conversational-search-service
implemented: false
---

# Story: 001-conversational-search-endpoint

## User Story

**As a** platform user
**I want** to POST a natural language query to `/api/search/conversational`
**So that** I receive ranked, access-filtered content results

## Acceptance Criteria

- [ ] **Given** a valid JWT, **When** I POST `{ query, sessionContext }` to `/api/search/conversational`, **Then** I receive `{ results: ContentSummary[], clarification?, summary }` with HTTP 200
- [ ] **Given** no JWT, **When** I POST to the endpoint, **Then** I receive HTTP 401
- [ ] **Given** `sessionContext` is omitted, **When** I POST, **Then** the endpoint treats it as a fresh session (no error)
- [ ] **Given** `query` is empty string, **When** I POST, **Then** I receive HTTP 400 with validation error
- [ ] **Given** Bedrock returns a clarification, **When** the endpoint responds, **Then** `clarification` field is populated and `results` is empty array

## Technical Notes

- Route: `POST /api/search/conversational` on Hono backend
- Auth: JWT validated at API Gateway boundary (existing pattern)
- Input schema validated with Zod: `{ query: string (min 1), sessionContext?: ConversationTurn[] }`
- Orchestrates: parseQuery → hybridSearch → filterByAccess
- Response content-type: `application/json`

## Dependencies

### Requires
- None (first story, defines the integration contract)

### Enables
- 002-llm-query-parsing (uses this endpoint's orchestration)
- 003-hybrid-search-ranking (used by this endpoint)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Query over 2000 chars | HTTP 400 validation error |
| sessionContext with 20+ turns | Truncate to last 10 turns before sending to LLM |
| Bedrock timeout (> 5s) | Trigger fallback flow (story 005) |

## Out of Scope

- Session persistence on server side
- Streaming responses
