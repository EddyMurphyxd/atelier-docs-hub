---
stage: domain-model
bolt: 014-conversational-search-service
created: 2026-04-24T00:00:00Z
---

# Static Domain Model: conversational-search-service

## Stories in Scope

- 001 — REST endpoint accepts NL query and returns results
- 002 — Bedrock Claude extracts structured filters from query
- 003 — pg_trgm + pgvector hybrid ranking
- 004 — `conversational_search` MCP tool registered and functional
- 005 — Graceful fallback to pg_trgm when Bedrock unavailable

---

## Entities

- **SearchSession** (transient, not persisted):
  - Properties: `sessionId: string`, `userId: UserId`, `turns: ConversationTurn[]`
  - Business Rules: A session is owned by a single user. Context is limited to the last 10 turns to bound LLM token usage. Sessions are client-scoped — no server-side persistence at MVP.

- **ConversationTurn**:
  - Properties: `turnId: TurnId`, `query: NaturalLanguageQuery`, `extractedFilters: ExtractedFilters | null`, `results: SearchResult[]`, `clarification: string | null`, `fallbackUsed: boolean`, `createdAt: Timestamp`
  - Business Rules: Every turn has exactly one query. A turn either produces results or a clarification — not both (clarification means LLM could not parse intent). `fallbackUsed: true` when Bedrock was unavailable and pg_trgm was used instead.

- **SearchResult**:
  - Properties: `contentId: ContentId`, `title: string`, `contentType: ContentType`, `authorId: UserId`, `publishedAt: Timestamp`, `hybridScore: HybridScore`, `cursor: SearchCursor`
  - Business Rules: Results are always access-filtered before being included in a turn. Score is non-negative and used for descending sort. Results are paginated in groups of 10.

---

## Value Objects

- **NaturalLanguageQuery**:
  - Properties: `raw: string` (1–2000 chars)
  - Constraints: Must be non-empty. Trimmed of leading/trailing whitespace on construction. Exceeding 2000 chars raises `ValidationError`.

- **ExtractedFilters**:
  - Properties: `keywords: string[]`, `contentType: ContentType | null`, `authorName: string | null`, `tags: string[]`, `dateRange: DateRange | null`
  - Constraints: All fields optional. At minimum one field must be non-null/non-empty for the filters to be considered "parsed" (otherwise clarification is returned). Immutable once created.

- **DateRange**:
  - Properties: `from: Timestamp | null`, `to: Timestamp | null`
  - Constraints: If both set, `from` must be ≤ `to`. Relative expressions ("last week") resolved to absolute timestamps at parse time.

- **HybridScore**:
  - Properties: `value: number` (0.0–1.0), `trgmComponent: number`, `vectorComponent: number`
  - Constraints: `value = TRGM_WEIGHT * trgmComponent + VECTOR_WEIGHT * vectorComponent`. Weights are named constants (`TRGM_WEIGHT = 0.6`, `VECTOR_WEIGHT = 0.4`). Value is always ≥ 0.

- **SearchCursor**:
  - Properties: `score: number`, `contentId: ContentId`
  - Constraints: Composite cursor for stable keyset pagination. Encodes `(hybridScore DESC, contentId)` as opaque base64 string passed to client.

- **UserId**, **ContentId**, **TurnId**: Opaque string wrappers (branded types). No business logic, prevent accidental mixing.

- **ContentType**: Enum — `image | text | document | code`

---

## Aggregates

- **SearchSession** (Aggregate Root):
  - Members: `ConversationTurn[]` (owned), `UserId`
  - Invariants:
    - Turns are append-only (no mutation of prior turns)
    - At most 10 turns sent to LLM as context (older turns silently dropped from LLM payload, but still present in session for UI display)
    - A session belongs to exactly one user
  - Note: Session is transient — constructed per request from client-provided `sessionContext` array. Not stored server-side.

- **ConversationTurn** (Aggregate Root — standalone when no session provided):
  - Members: `SearchResult[]` (owned)
  - Invariants:
    - Either `results` is non-empty OR `clarification` is non-null — never both non-null-and-non-empty simultaneously
    - `fallbackUsed` is immutable once set

---

## Domain Events

- **QueryParsed**:
  - Trigger: Bedrock Claude successfully extracts `ExtractedFilters` from a `NaturalLanguageQuery`
  - Payload: `{ turnId, extractedFilters, durationMs }`
  - Consumer: `ConversationalSearchService` (continues to hybrid search)

- **ClarificationRequired**:
  - Trigger: Bedrock Claude cannot extract actionable filters from query
  - Payload: `{ turnId, clarificationText, rawQuery }`
  - Consumer: `ConversationalSearchService` (returns clarification to caller, skips search)

- **FallbackActivated**:
  - Trigger: Bedrock call exceeds 5s timeout or returns 5xx
  - Payload: `{ turnId, reason: 'timeout' | 'bedrock-error', rawQuery }`
  - Consumer: `ConversationalSearchService` (switches to `SearchRepository.textSearch`)

- **SearchCompleted**:
  - Trigger: Hybrid search returns results (or empty set)
  - Payload: `{ turnId, resultCount, durationMs, fallbackUsed }`
  - Consumer: Application layer (log metrics, return response)

---

## Domain Services

- **ConversationalSearchService**:
  - Operations:
    1. `search(query: NaturalLanguageQuery, sessionContext: ConversationTurn[], userId: UserId): Promise<ConversationTurn>`
       - Orchestrates: parseQuery → hybridSearch → filterByAccess
       - Handles fallback internally — callers always receive a `ConversationTurn`
  - Dependencies: `QueryParsingPort`, `HybridSearchRepository`, `AccessCheckPort`

- **QueryParsingService**:
  - Operations:
    1. `parse(query: NaturalLanguageQuery, context: ConversationTurn[]): Promise<ExtractedFilters | ClarificationResult>`
       - Calls Bedrock Claude with structured extraction prompt
       - Applies 5s timeout; on failure emits `FallbackActivated`
  - Dependencies: `LLMPort` (Bedrock adapter)

- **HybridRankingService**:
  - Operations:
    1. `rank(filters: ExtractedFilters, userId: UserId, cursor?: SearchCursor): Promise<SearchResult[]>`
       - Executes combined pg_trgm + pgvector SQL
       - Applies access filter post-ranking via `AccessCheckPort`
       - Falls back to `textSearch` if `vectorSearch` fails (pgvector unavailable)
  - Dependencies: `HybridSearchRepository`, `AccessCheckPort`

---

## Repository Interfaces

- **HybridSearchRepository**:
  - Entity: `SearchResult`
  - Methods:
    - `hybridSearch(filters: ExtractedFilters, userId: UserId, cursor?: SearchCursor, limit: number): Promise<{ results: SearchResult[], nextCursor: SearchCursor | null }>`
    - `textSearch(query: string, userId: UserId, cursor?: SearchCursor, limit: number): Promise<{ results: SearchResult[], nextCursor: SearchCursor | null }>` (fallback — pg_trgm only)
  - Notes: Reads from existing `content` + `content_embeddings` tables. No writes. Access pre-filter applied in SQL WHERE via JOIN with access check (ADR-001 pattern).

- **LLMPort** (interface for Bedrock adapter):
  - Methods:
    - `extractFilters(query: NaturalLanguageQuery, context: ConversationTurn[]): Promise<ExtractedFilters | ClarificationResult>`
  - Notes: Implementations: `BedrockClaudeAdapter` (prod), `MockLLMAdapter` (test/dev). Timeout of 5s enforced at adapter level via `AbortSignal`.

- **AccessCheckPort** (reuse from 003-access-service):
  - Methods:
    - `filterAccessible(contentIds: ContentId[], userId: UserId): Promise<ContentId[]>`
  - Notes: Delegates to existing `canAccess` SQL UNION query (ADR-001). No reimplementation.

---

## Ubiquitous Language

| Term | Definition |
|------|-----------|
| **Natural Language Query** | A free-form text input from a user expressing what they want to find, without filter syntax |
| **Extracted Filters** | Structured search parameters (keywords, type, author, tags, date range) derived by LLM from a natural language query |
| **Clarification** | A question returned by the LLM when it cannot confidently extract filters — asks the user to rephrase |
| **Hybrid Search** | Combination of pg_trgm text relevance and pgvector cosine similarity, scored and ranked together |
| **Hybrid Score** | A weighted sum of text (0.6) and vector (0.4) relevance scores, in range [0, 1] |
| **Conversation Turn** | One exchange: one user query + one response (results or clarification) |
| **Session Context** | The ordered list of prior conversation turns sent to the LLM to enable query refinement |
| **Fallback** | Activation of plain pg_trgm text search when Bedrock is unavailable; always transparent to caller |
| **Search Cursor** | Opaque composite token encoding `(score, contentId)` for stable keyset pagination |
| **Access Filter** | The step that removes results the requesting user is not permitted to see (reuses ADR-001 logic) |
| **MCP Tool** | The `conversational_search` tool registered on the existing MCP server, exposing this service to Claude Desktop |

---

## Coverage Check

| Story | Domain Elements Covered |
|-------|------------------------|
| 001 — REST endpoint | `ConversationalSearchService.search()`, `SearchSession`, `ConversationTurn` |
| 002 — LLM query parsing | `QueryParsingService`, `LLMPort`, `ExtractedFilters`, `ClarificationResult`, `QueryParsed`, `ClarificationRequired` |
| 003 — Hybrid ranking | `HybridRankingService`, `HybridSearchRepository`, `HybridScore`, `SearchCursor` |
| 004 — MCP tool | `ConversationalSearchService.search()` (same domain, different presentation adapter) |
| 005 — Fallback | `FallbackActivated`, `HybridSearchRepository.textSearch()`, `fallbackUsed: boolean` |
