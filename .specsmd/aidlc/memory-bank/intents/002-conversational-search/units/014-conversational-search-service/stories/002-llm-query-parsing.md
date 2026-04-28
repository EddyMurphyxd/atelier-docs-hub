---
id: 002-llm-query-parsing
unit: 014-conversational-search-service
intent: 002-conversational-search
status: draft
priority: must
created: 2026-04-24T00:00:00Z
assigned_bolt: 014-conversational-search-service
implemented: false
---

# Story: 002-llm-query-parsing

## User Story

**As a** platform user
**I want** my natural language query to be understood by an AI
**So that** the search uses the right filters without me typing them explicitly

## Acceptance Criteria

- [ ] **Given** query "show me Python scripts from last week", **When** parsed by Bedrock Claude, **Then** `ExtractedFilters` contains `contentType: "code"`, `dateRange: { from: last-7-days }`, `keywords: ["Python"]`
- [ ] **Given** query "anything uploaded by Alice about machine learning", **When** parsed, **Then** filters contain `authorName: "Alice"`, `tags/keywords: ["machine learning"]`
- [ ] **Given** query with no recognisable filters, **When** parsed, **Then** response contains `clarification` string asking for more detail and `filters` is null
- [ ] **Given** Bedrock returns malformed JSON, **When** parsing, **Then** error is caught and fallback flow activates (story 005)
- [ ] **Given** sessionContext has prior turns, **When** parsing, **Then** Claude receives last ≤ 10 turns as context for refinement

## Technical Notes

- Use Bedrock Converse API (`@aws-sdk/client-bedrock-runtime`)
- System prompt defines JSON extraction schema — query passed as `user` role message only (prevents injection)
- Claude model selection: configurable via env var `BEDROCK_SEARCH_MODEL` (default: `claude-haiku-4-5-20251001` for cost; override to Sonnet for quality)
- Response schema: `{ filters: ExtractedFilters | null, clarification: string | null }`
- Parse response with Zod; treat parse failure as trigger for fallback

## Dependencies

### Requires
- 001-conversational-search-endpoint (orchestration context)

### Enables
- 003-hybrid-search-ranking (receives ExtractedFilters)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Bedrock rate limit (429) | Retry once with 1s delay, then fallback |
| Claude returns partial JSON | Zod parse fails → fallback activates |
| Query in non-English | Extract what Claude can; clarification if insufficient |

## Out of Scope

- Fine-tuning or custom model training
- Caching LLM responses
