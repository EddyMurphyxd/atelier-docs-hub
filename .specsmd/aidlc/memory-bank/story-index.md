# Global Story Index

## Overview
- **Total stories**: 72
- **Generated**: 72
- **Active (Must-only scope)**: 69
- **Last updated**: 2026-04-26

---

## Stories by Intent

### 001-ai-content-platform

#### 001-auth-service (4 stories)
- [x] **001-auth-service/001-user-login** — User logs in with email and password — Must — ✅ GENERATED
- [x] **001-auth-service/002-jwt-validation** — JWT validated on every protected request — Must — ✅ GENERATED
- [x] **001-auth-service/003-shareable-link-redirect** — Unauthenticated user redirected to login then back — Must — ✅ GENERATED
- [x] **001-auth-service/004-sso-ready-config** — Auth config via environment variables — Must — ✅ GENERATED

#### 002-content-service (5 stories)
- [x] **002-content-service/001-upload-content** — Creator uploads a content file with metadata — Must — ✅ GENERATED
- [x] **002-content-service/002-publish-content** — Creator publishes content to team visibility — Must — ✅ GENERATED
- [x] **002-content-service/003-preview-content** — User previews content inline via pre-signed URL — Must — ✅ GENERATED
- [x] **002-content-service/004-update-metadata** — Creator updates content metadata — Must — ✅ GENERATED
- [x] **002-content-service/005-blob-integrity** — S3 checksum + versioning ensures BLOB integrity — Must — ✅ GENERATED

#### 003-access-service (7 stories)
- [x] **003-access-service/001-manage-users** — Admin creates and deactivates users — Must — ✅ GENERATED
- [x] **003-access-service/002-manage-teams** — Admin creates teams and assigns members — Must — ✅ GENERATED
- [x] **003-access-service/003-default-team-visibility** — Content auto-shared with creator's teams on publish — Must — ✅ GENERATED
- [x] **003-access-service/004-explicit-grant** — Creator grants access to specific user or team — Must — ✅ GENERATED
- [x] **003-access-service/005-shareable-link** — Creator generates time-limited shareable link — Must — ✅ GENERATED
- [x] **003-access-service/006-revoke-access** — Creator or Admin revokes access immediately — Must — ✅ GENERATED
- [x] **003-access-service/007-access-check** — Reusable access check middleware — Must — ✅ GENERATED

#### 004-interaction-service (4 stories)
- [x] **004-interaction-service/001-react-to-content** — User reacts to content with an emoji — Must — ✅ GENERATED
- [x] **004-interaction-service/002-reaction-counts** — Aggregate reaction counts displayed on content — Must — ✅ GENERATED
- [x] **004-interaction-service/003-add-comment** — User adds a comment or reply to content — Must — ✅ GENERATED
- [x] **004-interaction-service/004-manage-comment** — User edits or deletes own comment — Must — ✅ GENERATED

#### 005-search-service (5 stories)
- [x] **005-search-service/001-browse-content** — User browses accessible content with pagination — Must — ✅ GENERATED
- [x] **005-search-service/002-search-content** — User searches content by query and filters — Must — ✅ GENERATED
- [x] **005-search-service/003-access-filtered-results** — Search results filtered to user's accessible content — Must — ✅ GENERATED
- [x] **005-search-service/004-nightly-embedding** — Nightly job embeds content via Bedrock Titan Embed V2 — Should — ✅ GENERATED
- [x] **005-search-service/005-related-content** — Related content panel on detail page — Should — ✅ GENERATED

#### 006-mcp-server (4 stories)
- [x] **006-mcp-server/001-mcp-tool-registration** — All 7 MCP tools registered with correct schemas — Must — ✅ GENERATED
- [x] **006-mcp-server/002-mcp-api-key-auth** — API key validated and resolved to user identity — Must — ✅ GENERATED
- [x] **006-mcp-server/003-mcp-http-transport** — MCP server runs as HTTP service (prod/Fargate) — Must — ✅ GENERATED
- [x] **006-mcp-server/004-mcp-stdio-transport** — MCP server runs via stdio (dev/Claude Desktop) — Must — ✅ GENERATED

#### 007-ai-content-platform-ui (8 stories)
- [x] **007-ai-content-platform-ui/001-login-page** — User logs in and is redirected correctly — Must — ✅ GENERATED
- [x] **007-ai-content-platform-ui/002-browse-page** — User browses accessible content — Must — ✅ GENERATED
- [x] **007-ai-content-platform-ui/003-content-detail-page** — User views content detail with preview and interactions — Must — ✅ GENERATED
- [x] **007-ai-content-platform-ui/004-upload-page** — Creator uploads and publishes content — Must — ✅ GENERATED
- [x] **007-ai-content-platform-ui/005-sharing-management** — Creator manages access grants and shareable links — Must — ✅ GENERATED
- [x] **007-ai-content-platform-ui/006-admin-team-management** — Admin manages teams and members — Must — ✅ GENERATED
- [x] **007-ai-content-platform-ui/007-admin-user-management** — Admin manages users and roles — Must — ✅ GENERATED
- [x] **007-ai-content-platform-ui/008-role-based-ui** — UI shows/hides actions based on user role — Must — ✅ GENERATED

#### 008-dev-environment (6 stories)
- [x] **008-dev-environment/001-docker-compose-stack** — Postgres + MinIO via docker-compose with health checks — Must — ✅ GENERATED
- [x] **008-dev-environment/002-seed-data** — Idempotent seed script with users, teams, sample content — Must — ✅ GENERATED
- [x] **008-dev-environment/003-bedrock-mock** — Local Bedrock embedding mock with deterministic vectors — Must — ✅ GENERATED
- [x] **008-dev-environment/004-dev-scripts** — pnpm scripts for up/down/reset/seed/migrate — Must — ✅ GENERATED
- [x] **008-dev-environment/005-ai-e2e-harness** — Test harness with per-run isolation for AI agent — Must — ✅ GENERATED
- [x] **008-dev-environment/006-env-bootstrap** — `.env.example` + local JWT keypair generation — Should — ✅ GENERATED

---

#### 009-ui-comments-reactions (5 stories)
- [x] **009-ui-comments-reactions/001-reactions-bar** — Reactions bar on content detail — Must — ✅ GENERATED
- [x] **009-ui-comments-reactions/002-reaction-toggle** — User toggles own reaction (optimistic) — Must — ✅ GENERATED
- [x] **009-ui-comments-reactions/003-comment-list** — Threaded comment list renders correctly — Must — ✅ GENERATED
- [x] **009-ui-comments-reactions/004-post-comment** — User posts a comment or reply — Must — ✅ GENERATED
- [x] **009-ui-comments-reactions/005-manage-comment** — User edits or deletes own comment — Must — ✅ GENERATED

#### 010-mcp-connection-ux (6 stories)
- [x] **010-mcp-connection-ux/001-generate-api-key** — User generates a personal API key — Must — ✅ GENERATED
- [x] **010-mcp-connection-ux/002-revoke-api-key** — User revokes an API key — Must — ✅ GENERATED
- [x] **010-mcp-connection-ux/003-connect-page** — Connect page with setup guide and config snippet — Must — ✅ GENERATED
- [x] **010-mcp-connection-ux/004-copy-config-snippet** — User copies claude_desktop_config.json snippet — Must — ✅ GENERATED
- [x] **010-mcp-connection-ux/005-get-connection-config-tool** — MCP tool returns connection config — Must — ✅ GENERATED
- [x] **010-mcp-connection-ux/006-api-key-backend** — Backend API key CRUD endpoints — Must — ✅ GENERATED

---

### 002-conversational-search

#### 014-conversational-search-service (5 stories)
- [x] **014-conversational-search-service/001-conversational-search-endpoint** — REST endpoint accepts NL query and returns results — Must — ✅ GENERATED
- [x] **014-conversational-search-service/002-llm-query-parsing** — Bedrock Claude extracts structured filters from query — Must — ✅ GENERATED
- [x] **014-conversational-search-service/003-hybrid-search-ranking** — pg_trgm + pgvector hybrid ranking — Must — ✅ GENERATED
- [x] **014-conversational-search-service/004-mcp-conversational-search-tool** — conversational_search MCP tool registered and functional — Must — ✅ GENERATED
- [x] **014-conversational-search-service/005-llm-fallback** — Graceful fallback to pg_trgm when Bedrock unavailable — Must — ✅ GENERATED

#### 015-conversational-search-ui (4 stories)
- [x] **015-conversational-search-ui/001-search-page-route** — Dedicated /search page renders with chat input — Must — ✅ GENERATED
- [x] **015-conversational-search-ui/002-submit-query-and-display-results** — User submits NL query and sees ranked result cards — Must — ✅ GENERATED
- [x] **015-conversational-search-ui/003-conversation-history-panel** — Turn history scrollable upward with query + result previews — Should — ✅ GENERATED
- [x] **015-conversational-search-ui/004-new-search-and-load-more** — Clear session and load more results within a turn — Must — ✅ GENERATED

### 003-non-technical-viewer-ux

#### 001-comment-author-api (1 story)
- [x] **001-comment-author-api/001-expose-author-email-on-comments** — Backend joins author email onto comment response — Must — ✅ GENERATED

#### 002-viewer-ux-ui (13 stories)
- [x] **002-viewer-ux-ui/001-toast-component** — Shared Toast notification component — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/002-centered-page-wrapper** — CenteredPage wrapper applied to Login/Upload/Search/Connect/Admin — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/003-content-detail-layout-reflow** — Two-row layout: preview+sidebar top, feedback full-width bottom — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/004-content-preview-fullsize-modal** — max-height scroll + "View full size" centered modal — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/005-summary-section-rename** — Rename AI Brief Analysis to Summary + disclaimer — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/006-reactions-hide-zero** — Hide reaction count when 0 — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/007-comment-composer-plain-language** — Remove markdown jargon; char counter threshold at 75% — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/008-comment-author-email-display** — Show authorEmail instead of authorId in comments — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/009-sharing-panel-ux** — Share button rename; viewer copy-link; email grant; revoke confirm — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/010-breadcrumb-navigation** — "← All content" breadcrumb on content detail — Must — ✅ GENERATED
- [x] **002-viewer-ux-ui/011-content-card-icons** — Replace Unicode glyphs with Lucide icons; add excerpt — Should — ✅ GENERATED *(deferred — not in active bolt plan)*
- [x] **002-viewer-ux-ui/012-browse-page-redesign** — Card list with preview strip; list/grid toggle — Should — ✅ GENERATED *(deferred — not in active bolt plan)*
- [x] **002-viewer-ux-ui/013-browse-empty-state** — Non-creator empty state with Search link — Should — ✅ GENERATED *(deferred — not in active bolt plan)*

---

## Stories by Status

- **Planned**: 0
- **Generated**: 72
- **In Progress**: 0
- **Completed**: 0
