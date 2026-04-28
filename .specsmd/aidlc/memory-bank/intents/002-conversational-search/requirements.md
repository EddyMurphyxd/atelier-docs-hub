---
intent: 002-conversational-search
phase: inception
status: inception-complete
created: 2026-04-24T00:00:00Z
updated: 2026-04-24T00:00:00Z
---

# Requirements: Conversational Search

## Intent Overview

An enhancement to the AI Content Platform that replaces keyword-based search with a conversational, AI-native experience. Users type natural language queries (e.g., "show me Python scripts uploaded last week by the ML team") and the system uses Claude via Bedrock to decompose the query into structured filters, executes a hybrid search (pg_trgm + pgvector), and returns ranked results. A dedicated `/search` page supports multi-turn conversation. A new MCP tool `conversational_search` exposes the same capability to Claude Desktop users. All results respect existing team/grant access rules.

## Business Goals

| Goal | Success Metric | Priority |
|------|----------------|----------|
| Make search feel natural and human | Users find content without knowing filter syntax | Must |
| Support multi-turn conversational refinement | Follow-up queries narrow results within session | Must |
| Expose conversational search via MCP | Claude Desktop users search via natural language | Must |
| Maintain access control parity with browse | Zero unauthorized results in search responses | Must |
| Degrade gracefully when LLM unavailable | Plain pg_trgm search still functions | Should |

---

## Functional Requirements

### FR-1: Conversational Search UI Page
- **Description**: A dedicated `/search` page provides a chat-like input where users type natural language queries. Results are displayed as content cards. Follow-up queries refine the current result set with multi-turn context retained per browser session.
- **Acceptance Criteria**:
  - Dedicated `/search` route renders a search input with conversation history panel
  - Users can type free-form natural language queries
  - Results display content cards (title, type, author, date) matching browse page style
  - Follow-up queries refine results within the same session context
  - Session context cleared on page refresh or explicit "New search" action
  - Results respect existing team/grant access rules
- **Priority**: Must

### FR-2: LLM Query Understanding
- **Description**: User input is sent to Claude (Bedrock) which extracts structured search parameters: keywords, content type, author name, tags, and date range. The structured payload is passed to the existing search backend.
- **Acceptance Criteria**:
  - Claude extracts at minimum: `keywords`, `contentType`, `authorName`, `tags`, `dateRange`
  - Unrecognised parameters ignored gracefully (no 500 errors)
  - If Claude cannot parse intent, a clarifying question is returned to the user (rendered in conversation panel)
  - LLM call p95 latency < 3s; combined end-to-end p95 < 4s
- **Priority**: Must

### FR-3: Hybrid Result Ranking
- **Description**: Search results ranked using a combination of pg_trgm text relevance and pgvector cosine similarity, reusing existing nightly-generated embeddings from 005-search-service.
- **Acceptance Criteria**:
  - Results ordered by hybrid score (text + vector), not purely chronological
  - Top 10 results shown per turn; "Load more" fetches next 10
  - Vector embeddings are the same nightly-generated vectors from 005-search-service (no new embedding pipeline)
- **Priority**: Must

### FR-4: MCP `conversational_search` Tool
- **Description**: A new MCP tool registered on the existing MCP server. Accepts a natural language query string and optional session context array. Returns ranked results and optional clarification text. Works with both HTTP and stdio transports.
- **Acceptance Criteria**:
  - Tool registered with name `conversational_search`
  - Input schema: `{ query: string, sessionContext?: ConversationTurn[] }`
  - Output schema: `{ results: ContentSummary[], clarification?: string, summary: string }`
  - Results filtered by API key owner's access permissions
  - Works with existing HTTP and stdio transports
  - Response includes a human-readable summary sentence
- **Priority**: Must

### FR-5: Conversation History Panel
- **Description**: The search page displays full turn history for the current session: each user query and the results/clarifications returned, scrollable upward.
- **Acceptance Criteria**:
  - Each turn shows: user query bubble, result count, up to 3 inline content card previews, "Show all" expander
  - Clarification responses from LLM shown as assistant message bubbles
  - History preserved during page session; cleared on refresh
- **Priority**: Should

### FR-6: Access-Filtered Results
- **Description**: All search results — both UI and MCP — filtered to content the requesting user/API key owner can access, reusing 003-access-service access-check logic.
- **Acceptance Criteria**:
  - No result returned that the user does not have access to
  - Access check adds < 50ms overhead to total response time
- **Priority**: Must

---

## Non-Functional Requirements

### Performance
| Requirement | Metric | Target |
|-------------|--------|--------|
| LLM query parsing | p95 latency | < 3s |
| Search execution | p95 latency | < 500ms |
| End-to-end (UI) | p95 latency | < 4s |
| MCP tool response | p95 latency | < 5s |

### Scalability
| Requirement | Metric | Target |
|-------------|--------|--------|
| Concurrent searches | Active sessions | 50 (MVP, internal tool) |

### Security
| Requirement | Notes |
|-------------|-------|
| All results access-filtered | Reuses 003-access-service, no bypass possible |
| MCP API key scoped | Results bound to key owner's permissions |
| LLM input sanitised | Query text passed as user content, not injected into system prompt |

### Reliability
| Requirement | Target |
|-------------|--------|
| LLM timeout fallback | If Bedrock > 5s, fall back to plain pg_trgm search with UI notice |
| Graceful degradation | Search page usable (plain text search) if LLM unavailable |

---

## Constraints

### Technical Constraints
- Reuses existing pgvector embeddings — no new embedding pipeline
- Must enhance, not replace, 005-search-service backend
- Must reuse existing MCP server infrastructure from 006-mcp-server
- Claude model via Bedrock (already configured) — no new AWS service
- Session context stored client-side only (no server-side session persistence at MVP)

### Business Constraints
- Must not break existing browse/search functionality in 005-search-service

---

## Assumptions

| Assumption | Risk if Invalid | Mitigation |
|------------|-----------------|------------|
| Bedrock Claude available in-region | Search degrades to plain text | Fallback to pg_trgm implemented |
| Nightly embeddings current enough for ranking | Stale vectors reduce ranking quality | Noted as open question; no mitigation at MVP |
| Internal users accept < 4s response time | Poor UX perception | Monitor and optimise post-launch |

---

## Open Questions

| Question | Owner | Resolution |
|----------|-------|------------|
| Which Claude model via Bedrock for query parsing? (Haiku for cost vs Sonnet for quality) | Architect | Pending |
| Should session context be persisted server-side for MCP continuity across tool calls? | Product | Deferred to future bolt |
