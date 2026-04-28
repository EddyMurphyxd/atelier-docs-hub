---
stage: plan
bolt: 007-ai-content-platform-ui
created: 2026-04-22T00:00:00Z
---

## Implementation Plan: ai-content-platform-ui

### Objective

Stand up the Vite + React SPA — login, browse, content detail, upload, sharing, and admin (users/teams) — connected to the existing backend API. Establish the visual basis of the app before interaction (reactions/comments) and search features land.

### Deliverables

- `apps/frontend/` Vite + React + TypeScript + Tailwind package
- 8 stories implemented as features under `src/features/{auth,content,sharing,admin}/`
- Shared layer: typed API client, auth context, role-based route guard, layout, modal, slide-over
- Vitest + React Testing Library tests for role guard, login page, MIME inference helper

### Dependencies

- Backend bolts 001-auth-service, 002-content-service, 003-access-service (complete) provide every endpoint consumed
- React 18, Vite 6, Tailwind 3, TanStack Query 5, React Router 6, jwt-decode 4

### Technical Approach

- Hexagonal-style separation: features own their API calls, shared owns transport + auth
- JWT in localStorage; decoded client-side for UI role gating; server enforces all permissions
- TanStack Query for server state; React context only for auth
- Tailwind theme borrows brand essentials from ezracounseling.com — warm canvas, serif/sans pairing, restrained shadows
- Multipart upload via XHR for native progress events

### Scope Cuts (Deprioritized)

- Reactions/comments (depends on 004-interaction-service) → render as a "later release" placeholder card
- Related content (depends on 005-search-service) → omitted from detail view
- Browse uses `/api/v1/content` owner-list endpoint as a temporary stand-in for the deferred search-backed browse

### Acceptance Criteria

- [x] All 8 pages implemented and connected to API
- [x] Role-based routing: Reviewers blocked from `/upload` and `/admin/*`
- [x] Login → JWT stored → protected routes accessible
- [x] Upload with progress bar → publish → redirect to detail page
- [x] Sharing slide-over: grant, generate link, revoke
- [x] Admin pages: user and team CRUD
- [x] Inline preview renders for IMAGE and DOCUMENT (PDF iframe); CODE/TEXT/MARKDOWN open in new tab
- [x] Empty states and loading affordances on all data pages
- [x] Vitest + RTL tests passing
- [x] TypeScript strict mode, no typecheck errors
