---
intent: 001-ai-content-platform
phase: inception
status: complete
created: 2026-04-20T00:00:00Z
updated: 2026-04-20T00:00:00Z
---

# Requirements: AI Content Platform

## Intent Overview

An internal platform for publishing, browsing, reviewing, and sharing AI-generated content (images, text, documents, code) among internal teams. Authors upload and manage content with metadata; team members browse, react, and comment; access is controlled via teams and per-user grants. A standalone MCP server enables LLMs to publish, search, and manage artifacts through natural conversation. Nightly semantic embeddings (Bedrock Titan Embed V2) surface related content.

## Business Goals

| Goal | Success Metric | Priority |
|------|----------------|----------|
| Enable structured publishing of AI-generated content | Creators publish content with metadata in < 2 min | Must |
| Enable team discovery and browsing | Users find relevant content via search/filter in < 30s | Must |
| Enable collaborative review | Reactions + comments visible on all accessible content | Must |
| Enable controlled sharing | Teams + per-user grants + time-limited links, fully revocable | Must |
| Expose platform via MCP | LLMs publish, search, manage artifacts via natural conversation | Must |
| Surface semantic relations | Related content panel populated nightly, costs < $1/month | Should |

---

## Functional Requirements

### FR-1: Content Upload & Publishing
- **Description**: Creators upload AI-generated content (image, text, document, code) with metadata (title, description, tags, content type). Files stored in S3; metadata in RDS. Video/audio deferred to future bolts.
- **Acceptance Criteria**:
  - Supported types: image (jpg, png, gif, webp), text/document (md, pdf, docx), code (any text file)
  - Upload progress indicator for files up to 500MB
  - Metadata form validated before submission
  - On publish: content auto-visible to all creator's teams + any explicitly granted users/teams
  - Time-limited shareable links grant access to authenticated users without explicit grant
- **Priority**: Must

### FR-2: Content Browsing & Search
- **Description**: Users see only content accessible to them (via team membership, direct grant, or valid shareable link). Browse in gallery/list view with search and filters.
- **Acceptance Criteria**:
  - Visibility: content shared with user's team(s) + directly granted + accessed via valid shareable link
  - Default view sorted by date descending
  - Search returns results within 500ms for up to 100k items (pg_trgm full-text search)
  - Filters: content type, author, tags, date range
  - Cursor-based pagination for large lists
- **Priority**: Must

### FR-3: Content Viewing & Preview
- **Description**: Users with access preview content inline via pre-signed S3 URLs. Download scoped to future bolts.
- **Acceptance Criteria**:
  - Inline preview: images, text, code, PDF
  - Pre-signed URLs time-limited (no permanent S3 exposure)
  - Unauthorized access → 403
  - "Related Content" panel on detail page (populated by FR-9)
- **Priority**: Must

### FR-4: Reactions & Comments
- **Description**: Users express sentiment via three emoji reactions: Love it 😍 / Looks OK 👍 / Got Questions ❓. One reaction per user per item, changeable. Threaded comments with markdown support.
- **Acceptance Criteria**:
  - One active reaction per user per item (replaces previous selection)
  - Aggregate counts per reaction on content card and detail page
  - Threaded comments (reply to comment), markdown formatting supported
  - Comments and reactions visible to all users with access to the content item
- **Priority**: Must

### FR-5: Role-Based Access Control
- **Description**: Three roles — Admin, Creator, Reviewer — enforced at API Gateway + application layer.
- **Acceptance Criteria**:
  - Admin: manage users, roles, teams, all content
  - Creator: upload, publish, manage own content, share with teams/individuals, generate shareable links
  - Reviewer: browse, view, react, comment on accessible content
  - Role enforced on all API endpoints; unauthorized actions → 403
- **Priority**: Must

### FR-6: Teams & Permission-Based Sharing
- **Description**: Admin creates and manages teams. Content auto-shared with creator's teams on publish. Creators can additionally share with other teams/users or generate time-limited links.
- **Acceptance Criteria**:
  - Admin creates teams, assigns/removes users
  - On publish: content auto-shared with all creator's teams (default team visibility)
  - Creator can additionally share with other teams or specific users
  - Creator generates time-limited shareable links (expiry options: 1h / 24h / 7d / custom)
  - Links accessible only to authenticated users; unauthenticated → login → redirect to content
  - Access revocable at any time; expiry enforced automatically
- **Priority**: Must

### FR-7: User Authentication
- **Description**: Email + password login, JWT (RS256) issued on success, validated at AWS API Gateway.
- **Acceptance Criteria**:
  - JWT returned on successful login, stored client-side
  - Expired/invalid JWT → 401
  - SSO-ready: issuer/JWKS endpoint configurable via environment variables
  - Shareable link flow: unauthenticated → login → redirect back to content seamlessly
- **Priority**: Must

### FR-8: MCP Server — AI Publishing & Management
- **Description**: Standalone MCP server enables LLMs to publish, search, and manage content artifacts through natural conversation.
- **Acceptance Criteria**:
  - Tools: `publish_content`, `search_content`, `get_content`, `list_content`, `get_comments`, `add_comment`, `update_metadata`
  - Auth: API key scoped to a user identity, passed by MCP client
  - HTTP transport in prod (Fargate); stdio transport for local dev / Claude Desktop
  - `publish_content`: accepts file + metadata, stores in S3, creates RDS record
  - `update_metadata`: updates title, tags, description
  - `search_content`: returns matching items + related suggestions (FR-9)
- **Priority**: Must

### FR-9: Semantic Content Relations
- **Description**: Nightly async job embeds content using AWS Bedrock Titan Embed V2, stores vector relations in RDS (pgvector). Users see "Related Content" panel; MCP surfaces suggestions alongside search results.
- **Acceptance Criteria**:
  - Embedding triggered nightly via EventBridge + Lambda (async, not blocking upload)
  - New/updated uploads flagged for next nightly run
  - Relations stored in RDS using pgvector extension
  - "Related Content" panel shows top 3–5 related items on content detail page
  - MCP `search_content` includes related suggestions in response
  - All embedding data stays within AWS VPC (Bedrock Titan Embed V2, no external API)
  - Incremental nightly cost < $0.05 at MVP scale
- **Priority**: Should

---

## Non-Functional Requirements

### Performance
| Requirement | Metric | Target |
|-------------|--------|--------|
| API response time | p95 (non-upload) | < 300ms |
| Search response time | p95 | < 500ms |
| Max upload size | File size | 500MB |

### Scalability
| Requirement | Target |
|-------------|--------|
| Concurrent users | 500 (internal platform) |
| Content items | 100k+ |

### Security
| Requirement | Detail |
|-------------|--------|
| Authentication | Custom JWT (RS256), validated at AWS API Gateway |
| Authorization | RBAC + team ACL + per-item grants, enforced at application layer |
| Transport | TLS 1.2+ enforced at API Gateway |
| Object storage | Private S3 buckets; pre-signed URLs only, time-limited |
| BLOB integrity | S3 checksums + versioning enabled |
| Embeddings | Bedrock Titan Embed V2 — in-VPC, data never leaves AWS |
| MCP auth | API key scoped to user identity |

### UX
| Requirement | Detail |
|-------------|--------|
| Non-technical users | Intuitive flows, no jargon, usable by all roles |
| Professional appearance | Polished UI — not a prototype look |
| Shareable link flow | Unauthenticated → login → redirect seamless |

### Budget
| Requirement | Target |
|-------------|--------|
| Prod monthly infrastructure | ≤ $100/month (~$60–70 estimated) |
| Embedding incremental cost | < $0.05/night at MVP scale |

### Reliability
| Metric | Target |
|--------|--------|
| Availability | 99.5% |
| RTO | < 2 hours |

### Compliance
| Requirement | Detail |
|-------------|--------|
| PII handling | Never log user email/name without audit trail |

---

## Constraints

### Technical Constraints
- TypeScript monorepo (pnpm workspaces): frontend (Vite+React), backend (Hono), MCP server (@modelcontextprotocol/sdk)
- RDS PostgreSQL t3.micro + pgvector + pg_trgm extensions; S3; AWS API Gateway — Terraform-managed
- MCP server: Lambda in dev, Fargate in prod; must support stdio transport for Claude Desktop
- Bedrock Titan Embed V2 for embeddings — in-VPC only

### Business Constraints
- Internal platform only — no public/anonymous access for v1
- No approval/publish workflow for v1 — creator publishes directly
- Video/audio support deferred to future bolts
- Download functionality deferred to future bolts
- 2-day delivery timeline for MVP

---

## Assumptions

| Assumption | Risk if Invalid | Mitigation |
|------------|-----------------|------------|
| All users are internal (single org) | Access gaps if external users added | Design ACL to support org isolation later |
| File sizes up to 500MB sufficient | Large model files may exceed limit | Make limit configurable via env var |
| pgvector available on RDS PostgreSQL | Extension not available on t3.micro | Verify at infra setup; fallback to separate vector store |
| MCP clients support API key auth | Some clients may not support auth headers | Provide token-in-URL fallback for MCP (time-limited) |

---

## Open Questions

| Question | Owner | Due Date | Resolution |
|----------|-------|----------|------------|
| Should content have a draft state before publishing? | Product | TBD | Pending |
| Video/audio preview — which future bolt? | Product | TBD | Deferred |
| Download functionality — which future bolt? | Product | TBD | Deferred |
