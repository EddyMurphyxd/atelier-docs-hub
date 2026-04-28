---
unit: 005-search-service
intent: 001-ai-content-platform
phase: inception
status: complete
created: 2026-04-20T00:00:00Z
updated: 2026-04-20T00:00:00Z
---

# Unit Brief: Search Service

## Purpose

Handles content browsing, full-text search, and semantic related-content discovery. All results are filtered to content the requesting user has access to.

## Scope

### In Scope
- Browse: list accessible content, sorted by date descending, cursor paginated
- Full-text search via pg_trgm (title, tags, description)
- Filters: content type, author, tags, date range
- Nightly embedding job: EventBridge → Lambda → Bedrock Titan Embed V2 → pgvector in RDS
- Related content: top 3–5 semantically similar items per content detail page
- MCP search_content includes related suggestions in response

### Out of Scope
- Access control (delegates check to 003-access-service)
- Content metadata storage → 002-content-service
- Video/audio indexing → future bolt

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-2 | Browse + search + filter accessible content, cursor pagination | Must |
| FR-9 | Nightly semantic embeddings (Bedrock Titan Embed V2), related content panel | Should |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| ContentIndex | Denormalized search view of content | contentId, title, description, tags, contentType, authorId, publishedAt, embeddingVector |
| EmbeddingJob | Tracks nightly embedding run | id, runAt, itemsProcessed, status |

### Key Operations
| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| browseContent | List accessible content with cursor pagination | userId, filters, cursor | ContentItem[], nextCursor |
| searchContent | Full-text search on accessible content | userId, query, filters | ContentItem[] |
| getRelated | Top N related items by vector similarity | contentId, userId, N | ContentItem[] |
| runEmbeddingJob | Nightly: embed pending items, store vectors | — | EmbeddingJob |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 5 |
| Must Have | 3 |
| Should Have | 2 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-browse-content | User browses accessible content with pagination | Must | Planned |
| 002-search-content | User searches content by query and filters | Must | Planned |
| 003-access-filtered-results | Search results filtered to user's accessible content | Must | Planned |
| 004-nightly-embedding | Nightly job embeds content via Bedrock Titan Embed V2 | Should | Planned |
| 005-related-content | Related content panel on detail page | Should | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 001-auth-service | JWT validation |
| 002-content-service | Content metadata as search source |
| 003-access-service | Access-filtered content lists |

### Depended By
| Unit | Reason |
|------|--------|
| 006-mcp-server | search_content tool with related suggestions |
| 007-ai-content-platform-ui | Browse page, search results, related content panel |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| AWS Bedrock Titan Embed V2 | Semantic embeddings (nightly) | Low — in-VPC, batch |
| AWS EventBridge | Nightly job scheduler | Low |
| AWS RDS + pgvector | Vector storage + similarity queries | Medium — pgvector extension must be enabled |

---

## Technical Context

### Suggested Technology
- pg_trgm extension for full-text search (GIN index on title + tags)
- pgvector extension for vector similarity (cosine distance, IVFFlat index)
- AWS Bedrock SDK (`@aws-sdk/client-bedrock-runtime`) for Titan Embed V2
- Lambda for nightly embedding job (EventBridge trigger)
- Cursor pagination via `publishedAt + id` composite cursor

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| AWS Bedrock | Embedding generation | AWS SDK |
| AWS EventBridge | Nightly trigger | Scheduled rule |
| pgvector | Vector similarity query | Prisma $queryRaw |

### Data Storage
| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| Search index | PostgreSQL (pg_trgm GIN) | 100k rows | Updated on publish |
| Embedding vectors | PostgreSQL (pgvector) | 100k × 1536 dims | Updated nightly |

---

## Constraints

- pgvector must be enabled on RDS PostgreSQL t3.micro (verify at infra setup)
- Embedding job must not block user-facing requests (async Lambda)
- Bedrock calls stay within AWS VPC (no data leaves AWS)
- Search must filter to accessible content only (no data leaks across access boundaries)

---

## Success Criteria

### Functional
- [ ] Browse returns only accessible content
- [ ] Search returns results within 500ms p95 for 100k items
- [ ] Related content panel shows 3–5 items
- [ ] Nightly embedding runs without user-facing impact

### Non-Functional
- [ ] Embedding incremental cost < $0.05/night at MVP scale

### Quality
- [ ] Code coverage > 50%

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 005-search-service | ddd-construction-bolt | 001, 002, 003, 004, 005 | Browse + search + semantic layer |
