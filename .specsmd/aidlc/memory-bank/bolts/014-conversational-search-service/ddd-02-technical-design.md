---
stage: technical-design
bolt: 014-conversational-search-service
created: 2026-04-24T01:00:00Z
---

# Technical Design: conversational-search-service

## Architecture Pattern

**Domain-Driven Layering** (consistent with system-architecture.md and existing backend units).

Synchronous REST for the API surface. No new async events — the LLM call is synchronous (with timeout) within the request lifecycle. Session context is passed by the client on each request (stateless server).

Rationale: Matches the existing Hono backend pattern established by bolts 001–006. Avoids introducing new async infrastructure for a single new endpoint.

---

## Layer Structure

```text
apps/backend/src/
├── domain/search/conversational/
│   ├── ConversationalSearchService.ts      ← orchestrator
│   ├── QueryParsingService.ts              ← LLM call + fallback
│   ├── HybridRankingService.ts             ← scoring logic
│   ├── entities/
│   │   ├── ConversationTurn.ts
│   │   └── SearchResult.ts
│   ├── value-objects/
│   │   ├── NaturalLanguageQuery.ts
│   │   ├── ExtractedFilters.ts
│   │   ├── HybridScore.ts
│   │   └── SearchCursor.ts
│   ├── ports/
│   │   ├── LLMPort.ts                      ← interface
│   │   ├── HybridSearchRepository.ts       ← interface
│   │   └── AccessCheckPort.ts              ← interface (reuse from 003)
│   └── errors/
│       ├── QueryTooLongError.ts
│       └── SearchUnavailableError.ts
│
├── application/search/conversational/
│   └── ConversationalSearchUseCase.ts      ← input validation, dto mapping
│
├── infrastructure/
│   ├── bedrock/
│   │   ├── BedrockClaudeAdapter.ts         ← LLMPort impl, Converse API
│   │   └── MockLLMAdapter.ts               ← dev/test stub
│   └── search/
│       └── PrismaHybridSearchRepository.ts ← HybridSearchRepository impl
│
└── api/routes/
    └── conversational-search.route.ts      ← Hono route handler

packages/mcp-server/src/
└── tools/
    └── conversational-search.tool.ts       ← MCP tool registration
```

---

## API Design

### REST Endpoint

**Route**: `POST /api/v1/search/conversational`
**Auth**: JWT — validated at API Gateway boundary (existing pattern)

**Request Schema**:
```typescript
{
  query: string;           // 1–2000 chars, required
  sessionContext?: {       // optional, last N turns from client
    turnId: string;
    query: string;
    extractedFilters: ExtractedFilters | null;
    results: { contentId: string; title: string }[];  // summary only
    clarification: string | null;
    fallbackUsed: boolean;
  }[];
  cursor?: string;         // opaque base64 cursor for load-more
  limit?: number;          // default 10, max 50
}
```

**Response Schema (200 OK)**:
```typescript
{
  turnId: string;
  results: {
    contentId: string;
    title: string;
    contentType: 'image' | 'text' | 'document' | 'code';
    authorId: string;
    authorName: string;
    publishedAt: string;   // ISO 8601
    hybridScore: number;   // 0.0–1.0
  }[];
  clarification: string | null;
  nextCursor: string | null;
  fallback: boolean;       // true when Bedrock unavailable
  summary: string;         // "Found N results for your query"
}
```

**Error Responses**:

| Status | Code | Condition |
|--------|------|-----------|
| 400 | `VALIDATION_ERROR` | query empty or > 2000 chars |
| 401 | `UNAUTHORIZED` | Missing or invalid JWT |
| 503 | `SEARCH_UNAVAILABLE` | Both Bedrock AND RDS unavailable |

---

### MCP Tool: `conversational_search`

**Registered in**: `packages/mcp-server/src/tools/conversational-search.tool.ts`
**Transported via**: existing HTTP and stdio transports (no new server process)

**Tool Input Schema**:
```json
{
  "name": "conversational_search",
  "description": "Search the AI content platform using a natural language query. Returns ranked, access-filtered results. Supports multi-turn refinement via sessionContext.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string",
        "description": "Natural language search query (e.g. 'Python scripts from last week')"
      },
      "sessionContext": {
        "type": "array",
        "description": "Prior conversation turns for multi-turn refinement (optional)",
        "items": { "type": "object" }
      }
    },
    "required": ["query"]
  }
}
```

**Tool Output**:
```json
{
  "results": [
    {
      "contentId": "...",
      "title": "...",
      "contentType": "code",
      "authorName": "...",
      "publishedAt": "2026-04-20T00:00:00Z"
    }
  ],
  "clarification": null,
  "summary": "Found 8 Python scripts uploaded in the last 7 days.",
  "fallback": false
}
```

**Implementation**: MCP tool handler calls `ConversationalSearchUseCase` directly (same process, internal function call — not HTTP). API key → userId resolution via existing MCP auth middleware from bolt 006.

---

## Bedrock Integration Design

### Prompt Architecture

**System prompt** (static, defines extraction schema — never contains user input):
```
You are a search filter extractor. Given a natural language query and optional conversation context,
extract structured search filters as JSON. Return ONLY valid JSON matching this schema:

{
  "filters": {
    "keywords": string[],
    "contentType": "image" | "text" | "document" | "code" | null,
    "authorName": string | null,
    "tags": string[],
    "dateRange": { "from": "ISO8601" | null, "to": "ISO8601" | null } | null
  } | null,
  "clarification": string | null
}

Rules:
- If you can extract filters, set "filters" and leave "clarification" null
- If the query is too vague, set "clarification" to a helpful question and "filters" to null
- Never include both filters and clarification
- Today's date: {TODAY_ISO}
```

**User message** (dynamic — only the query and summarised context):
```
Query: {query}
Context: {last 10 turns as compact JSON summary}
```

### Bedrock Client Configuration

```typescript
const client = new BedrockRuntimeClient({ region: process.env.AWS_REGION });
const command = new ConverseCommand({
  modelId: process.env.BEDROCK_SEARCH_MODEL ?? 'claude-haiku-4-5-20251001',
  messages: [{ role: 'user', content: [{ text: userMessage }] }],
  system: [{ text: systemPrompt }],
  inferenceConfig: { maxTokens: 512, temperature: 0 },
});
```

### Timeout & Fallback

```typescript
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 5_000);
try {
  const response = await client.send(command, { abortSignal: controller.signal });
  // parse response with Zod
} catch (err) {
  // AbortError or BedrockServiceException → emit FallbackActivated, use textSearch
} finally {
  clearTimeout(timeout);
}
```

---

## Hybrid Search SQL Design

### Query Structure (Prisma `$queryRaw`)

```sql
WITH trgm_scored AS (
  SELECT
    c.id                                           AS content_id,
    c.title,
    c.content_type,
    c.author_id,
    c.published_at,
    similarity(c.title || ' ' || c.description || ' ' || array_to_string(c.tags, ' '), $1) AS trgm_score
  FROM content c
  WHERE
    c.published_at IS NOT NULL   -- published only
    AND c.id = ANY($2::uuid[])   -- pre-filtered to accessible content IDs
    AND (
      $1 = ''                    -- no keyword: include all
      OR similarity(c.title || ' ' || c.description || ' ' || array_to_string(c.tags, ' '), $1) > 0.1
    )
    AND ($3::content_type IS NULL OR c.content_type = $3)   -- contentType filter
    AND ($4::text IS NULL OR c.author_name ILIKE '%' || $4 || '%')  -- authorName filter
    AND ($5::timestamptz IS NULL OR c.published_at >= $5)   -- dateRange.from
    AND ($6::timestamptz IS NULL OR c.published_at <= $6)   -- dateRange.to
),
vector_scored AS (
  SELECT
    ce.content_id,
    1 - (ce.embedding <=> $7::vector) AS vector_score   -- cosine similarity
  FROM content_embeddings ce
  WHERE ce.content_id IN (SELECT content_id FROM trgm_scored)
),
hybrid AS (
  SELECT
    t.content_id,
    t.title,
    t.content_type,
    t.author_id,
    t.published_at,
    (0.6 * t.trgm_score + 0.4 * COALESCE(v.vector_score, 0)) AS hybrid_score
  FROM trgm_scored t
  LEFT JOIN vector_scored v ON t.content_id = v.content_id
)
SELECT *
FROM hybrid
WHERE
  ($8 IS NULL OR (hybrid_score, content_id) < ($8::numeric, $9::uuid))  -- cursor
ORDER BY hybrid_score DESC, content_id DESC
LIMIT $10;
```

**Parameters**: `[$1=keywords, $2=accessibleContentIds, $3=contentType, $4=authorName, $5=dateFrom, $6=dateTo, $7=queryEmbedding, $8=cursorScore, $9=cursorId, $10=limit]`

**Access pre-filter**: `accessibleContentIds` fetched before this query via `AccessCheckPort.filterAccessible` (ADR-001 pattern — single SQL UNION). This avoids a JOIN within the hybrid query and keeps the access logic owned by `003-access-service`.

**Query embedding**: For the vector component, the raw query keywords are embedded on-the-fly using Bedrock Titan Embed V2. This is a separate, fast call (< 100ms typical). If embedding fails, vector component is omitted (fallback to trgm-only weighting: `1.0 * trgm_score`).

### Fallback (pg_trgm only)

```sql
SELECT id, title, content_type, author_id, published_at,
       similarity(title || ' ' || description, $1) AS score
FROM content
WHERE id = ANY($2::uuid[])
  AND similarity(title || ' ' || description, $1) > 0.1
ORDER BY score DESC, id DESC
LIMIT $3;
```

Used when: Bedrock Claude call fails (story 005).

---

## Data Model

**No new tables or migrations required.** This service reads from:

| Table | Usage |
|-------|-------|
| `content` | Title, description, tags, contentType, authorId, publishedAt — all existing columns |
| `content_embeddings` | `content_id`, `embedding` (vector) — populated nightly by 005-search-service |

**Read-only**: No INSERT/UPDATE/DELETE from this service.

---

## Security Design

| Concern | Approach |
|---------|---------|
| Input injection | Query passed as `user` role in Bedrock Converse API — system prompt is static and never interpolated with user input |
| Access control | `AccessCheckPort.filterAccessible` applied before results returned — consistent with ADR-001 |
| MCP API key | Resolved to `userId` by existing 006-mcp-server auth middleware — no new auth logic |
| JWT validation | API Gateway boundary (existing) — no per-service validation |
| Secrets | `BEDROCK_SEARCH_MODEL`, `AWS_REGION` via env vars — no hardcoded credentials |
| Query length | Zod validation at application layer — max 2000 chars, prevents excessive Bedrock token consumption |

---

## NFR Implementation

### Latency (p95 < 4s end-to-end)

| Step | Budget |
|------|--------|
| Bedrock Claude (filter extraction) | ≤ 3s (5s hard timeout → fallback) |
| Access check (`AccessCheckPort`) | ≤ 50ms |
| Query embedding (Titan Embed V2) | ≤ 100ms |
| Hybrid SQL | ≤ 300ms |
| Response serialisation | ≤ 50ms |
| **Total** | **≤ 3.5s typical, ≤ 5s at fallback path** |

Titan Embed V2 call for query vector runs **in parallel** with access check — both are independent and can be `Promise.all`'d, saving ~100ms on the critical path.

### Reliability (fallback)

```text
Bedrock Claude call
  ├─ Success → ExtractedFilters → hybrid search
  └─ Timeout (5s) / 5xx / parse error
       └─ FallbackActivated
            └─ textSearch (pg_trgm only, no vector component)
                 └─ Response with fallback: true
```

Both Bedrock and RDS down → `SearchUnavailableError` → HTTP 503.

### Pagination

Keyset cursor: `base64(JSON.stringify({ score, contentId }))`. Stable under concurrent inserts (score + id are immutable). Client passes cursor in `POST` body for load-more (consistent with stateless POST design).

---

## Integration Points

| Integration | Adapter | Config |
|-------------|---------|--------|
| Bedrock Claude (filter extraction) | `BedrockClaudeAdapter` | `BEDROCK_SEARCH_MODEL` env var |
| Bedrock Titan Embed V2 (query vector) | Reuse existing embedding client from 005-search-service infra | `BEDROCK_EMBED_MODEL` env var |
| RDS PostgreSQL | Prisma `$queryRaw` | Existing `DATABASE_URL` |
| 003-access-service | `AccessCheckPort` — internal function call (same process) | None |
| 006-mcp-server | Tool registration at startup | None — same monorepo |

---

## File Locations Summary

| Artifact | Path |
|----------|------|
| Domain service | `apps/backend/src/domain/search/conversational/ConversationalSearchService.ts` |
| LLM port | `apps/backend/src/domain/search/conversational/ports/LLMPort.ts` |
| Bedrock adapter | `apps/backend/src/infrastructure/bedrock/BedrockClaudeAdapter.ts` |
| Hybrid search repo | `apps/backend/src/infrastructure/search/PrismaHybridSearchRepository.ts` |
| Hono route | `apps/backend/src/api/routes/conversational-search.route.ts` |
| MCP tool | `packages/mcp-server/src/tools/conversational-search.tool.ts` |
| Use case | `apps/backend/src/application/search/conversational/ConversationalSearchUseCase.ts` |
