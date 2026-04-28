---
id: 005-llm-fallback
unit: 014-conversational-search-service
intent: 002-conversational-search
status: draft
priority: must
created: 2026-04-24T00:00:00Z
assigned_bolt: 014-conversational-search-service
implemented: false
---

# Story: 005-llm-fallback

## User Story

**As a** platform user
**I want** search to still work even when the AI is unavailable
**So that** I can find content regardless of Bedrock status

## Acceptance Criteria

- [ ] **Given** Bedrock call exceeds 5s timeout, **When** fallback activates, **Then** pg_trgm full-text search runs using the raw query string
- [ ] **Given** Bedrock returns HTTP 5xx, **When** fallback activates, **Then** pg_trgm search runs and response includes `{ fallback: true }` field
- [ ] **Given** fallback is active, **When** results returned, **Then** response HTTP status is still 200 (not 503)
- [ ] **Given** fallback results, **When** UI receives them, **Then** a notice "AI search unavailable — showing text search results" is displayed (via `fallback: true` flag)
- [ ] **Given** MCP tool in fallback mode, **When** responding, **Then** `summary` includes "(plain text search — AI unavailable)"

## Technical Notes

- Fallback is triggered by: Bedrock timeout (AbortSignal 5000ms), Bedrock HTTP 5xx, Zod parse failure on LLM response
- Fallback search: existing `searchContent(query, filters={})` from 005-search-service (pg_trgm only)
- Response shape unchanged: `{ results, summary, fallback: true }`
- Log fallback events to CloudWatch with reason tag for monitoring
- Do NOT surface Bedrock error details to client (generic fallback message only)

## Dependencies

### Requires
- 001-conversational-search-endpoint (orchestration handles fallback decision)
- 003-hybrid-search-ranking (fallback bypasses this, uses pg_trgm only)

### Enables
- None (reliability story)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Both Bedrock and RDS unavailable | HTTP 503 with user-friendly error message |
| Fallback query returns no results | Empty results array, `fallback: true`, no error |

## Out of Scope

- Circuit breaker pattern (simple timeout at MVP)
- Alerting/paging on fallback rate (CloudWatch metric available but no alarm defined)
