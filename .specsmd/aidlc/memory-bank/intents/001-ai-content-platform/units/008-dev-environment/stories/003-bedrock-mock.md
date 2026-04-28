---
id: 003-bedrock-mock
unit: 008-dev-environment
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 008-dev-environment
implemented: true
---

# Story: 003-bedrock-mock

## User Story

**As a** developer or AI E2E agent
**I want** a local mock for AWS Bedrock Titan Embed V2
**So that** I can run the nightly embedding flow and semantic-relations features without hitting AWS (cost, network, privacy)

## Acceptance Criteria

- [ ] **Given** `BEDROCK_MOCK=true`, **When** the search worker calls `embed(text)`, **Then** the mock returns a 1024-dim vector (matching Titan V2 schema)
- [ ] **Given** the same input text, **When** the mock is called twice, **Then** it returns the identical vector (deterministic — hash-derived)
- [ ] **Given** different input text, **When** the mock is called, **Then** vectors differ such that pgvector cosine distance reflects "different content"
- [ ] **Given** `BEDROCK_MOCK` is unset, **When** the worker runs, **Then** it uses the real AWS Bedrock client unchanged
- [ ] **Given** the mock is in use, **When** the AI E2E agent triggers the nightly embedding job, **Then** it completes in < 1s for the seeded dataset

## Technical Notes

- Mock lives in `src/packages/ai-clients/src/bedrock-mock.ts`, exported behind the same interface as the real client
- Vector derivation: deterministic — hash text → seed PRNG → sample 1024 floats normalized to unit length
- Selected at runtime via factory: `createBedrockClient({ mock: process.env.BEDROCK_MOCK === 'true' })`
- No branching of business logic — only the client implementation differs
- Mock is also used by unit tests for `005-search-service`

## Dependencies

### Requires
- 005-search-service (defines the embedding interface)

### Enables
- 005-ai-e2e-harness (deterministic embeddings → stable assertions)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Empty text input | Returns zero vector (or rejects per real-client contract) |
| Very long text (> Titan token limit) | Mirrors real-client truncation behavior |
| `BEDROCK_MOCK=true` accidentally set in prod | Startup health check refuses to boot if `NODE_ENV=production` |

## Out of Scope

- Mocking other Bedrock models (only embeddings used in v1)
- Realistic semantic similarity (deterministic ≠ semantically meaningful — fine for E2E, not for ML evaluation)
