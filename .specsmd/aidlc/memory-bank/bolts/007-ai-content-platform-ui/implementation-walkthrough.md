---
stage: implement
bolt: 007-ai-content-platform-ui
created: 2026-04-22T00:00:00Z
---

## Implementation Walkthrough: ai-content-platform-ui

### Summary

Greenfield Vite + React SPA brought up under `apps/frontend/`. All eight UI stories implemented end-to-end against the existing backend, with a brand-driven Tailwind theme that gives the documents hub a warm, editorial feel. Reactions, comments, and related-content panels are rendered as placeholders pending the deferred interaction and search bolts.

### Structure Overview

The package follows the project's "feature-based" frontend convention: each feature folder owns its pages, components, and API module, while `shared/` holds the transport, auth, and UI primitives reused across features. Routing and providers are wired at the top level (`App.tsx`); the router uses a single nested layout route guarded by `RoleRoute`, and individual admin/upload routes layer on a stricter `allowedRoles` check.

### Completed Work

Configuration and entry:

- [x] `apps/frontend/package.json` — pnpm workspace package, dev/build/test scripts, dependencies pinned
- [x] `apps/frontend/vite.config.ts` — dev server proxy for `/api` and `/s`
- [x] `apps/frontend/tsconfig.json` — strict TypeScript with bundler module resolution
- [x] `apps/frontend/tailwind.config.js` — brand palette (canvas, surface, ink, accent, sand, terracotta, sage), serif/sans font pairing, soft shadows
- [x] `apps/frontend/postcss.config.js` — Tailwind + autoprefixer
- [x] `apps/frontend/vitest.config.ts` — jsdom environment override for the local package
- [x] `apps/frontend/index.html`, `src/main.tsx`, `src/App.tsx` — bootstrap, providers, router
- [x] `src/index.css` — Tailwind layers + component classes (`btn-primary`, `card`, `input`, `chip`, `label`)
- [x] `src/test-setup.ts` — installs an in-memory Storage shim to defuse the Node 25 / jsdom localStorage clash
- [x] `src/vite-env.d.ts` — Vite client types for `import.meta.env`

Shared layer:

- [x] `src/shared/types.ts` — Role, Content, Grant, ShareableLink, Envelope types mirroring the backend
- [x] `src/shared/api/client.ts` — typed fetch wrapper, auto-attached bearer token, ApiError class
- [x] `src/shared/auth/auth-context.tsx` — provider, `useAuth` hook, JWT parsing and expiry check
- [x] `src/shared/auth/role-route.tsx` — combined "must be authenticated" + "role must be allowed" guard, preserves redirect target in sessionStorage
- [x] `src/shared/components/Layout.tsx` — top bar, sidebar with role-conditional links, outlet
- [x] `src/shared/components/PageHeader.tsx` — eyebrow + serif title + description + actions
- [x] `src/shared/components/EmptyState.tsx` — centered card with optional CTA
- [x] `src/shared/components/Modal.tsx` — accessible escape-to-close modal with footer slot
- [x] `src/shared/components/SlideOver.tsx` — right-anchored slide-over panel for sharing

Auth feature (story 001):

- [x] `src/features/auth/api.ts` — `loginRequest`
- [x] `src/features/auth/LoginPage.tsx` — centered card form, inline validation, redirect handoff
- [x] `src/features/auth/LoginPage.test.tsx` — invalid email, short password, successful login

Content feature (stories 002, 003, 004):

- [x] `src/features/content/api.ts` — list/get/preview/publish/update/upload + MIME→kind helper; XHR upload exposes progress events
- [x] `src/features/content/ContentCard.tsx` — kind glyph, serif title, draft/published indicator, tag chips
- [x] `src/features/content/BrowsePage.tsx` — TanStack `useInfiniteQuery`, "Load more" cursor pagination, empty state
- [x] `src/features/content/ContentPreview.tsx` — image/PDF inline; code/text/markdown opens in new tab (signed URL)
- [x] `src/features/content/ContentDetailPage.tsx` — two-column layout, metadata sidebar, publish + share controls, 403/404 friendly screens, "Coming soon" reactions placeholder
- [x] `src/features/content/UploadPage.tsx` — drag-drop zone, MIME-inferred kind, 20 MB client-side guard, progress bar, beforeunload warning
- [x] `src/features/content/api.test.ts` — `inferKindFromMime` cases

Sharing feature (story 005):

- [x] `src/features/sharing/api.ts` — grants list/create/revoke + links list/create/revoke
- [x] `src/features/sharing/SharingPanel.tsx` — slide-over with current grants, grant form (user/team toggle), shareable-link generator with preset chips and clipboard copy

Admin feature (stories 006, 007):

- [x] `src/features/admin/api.ts` — admin users/teams CRUD wrappers
- [x] `src/features/admin/UsersPage.tsx` — search, table, create-user modal, deactivate (self-deactivate blocked client-side)
- [x] `src/features/admin/TeamsPage.tsx` — team card grid, create-team modal, manage-members modal

Role-based UI (story 008):

- [x] `src/shared/auth/role-route.tsx` — used at the layout, upload, and admin route levels
- [x] `src/shared/components/Layout.tsx` — Upload button and Admin nav links rendered conditionally on role
- [x] `src/shared/auth/role-route.test.tsx` — unauth redirect with redirect-target preservation, role mismatch redirect, allowed render

### Key Decisions

- **Brand voice over default SaaS**: Tailwind theme directly inspired by ezracounseling.com — warm off-white canvas, serif `Cormorant Garamond` headings paired with `Inter` body, muted teal-slate accent, restrained shadows. The intent is for the documents hub to feel curated, not dense.
- **Local Tailwind component classes** (`.btn-primary`, `.card`, `.input`) instead of a UI library. Keeps the bundle small (244 KB JS / 18 KB CSS gzipped to ~76 KB / ~4 KB) and the visual language consistent.
- **JWT decoded client-side for UI gating only**: every authoritative permission check still happens on the backend. The client merely hides actions to keep the interface uncluttered.
- **Owner-list as Browse stand-in**: the search bolt is deferred, so `BrowsePage` calls `GET /api/v1/content` (caller's own content). The empty state explicitly invites Creators to upload, which keeps the flow demonstrable without a real corpus.
- **XHR for upload progress**: native `fetch` does not expose request progress events; using `XMLHttpRequest` was the cheapest way to get a real progress bar without adding a streaming abstraction.
- **In-memory storage shim in tests**: Node 25 ships an experimental `localStorage` global that shadows jsdom's. The test-setup installs a tiny conformant shim so `localStorage.clear()` and friends work as expected.
- **Reactions/comments rendered as placeholder card**: rather than hiding the section entirely, a quiet "Engagement features arrive in a later release" card preserves the layout that the eventual interaction bolt will fill in.

### Deviations from Plan

- Inline syntax highlighting for CODE files was not implemented — the preview opens the signed URL in a new tab instead, with a note that inline rendering is forthcoming. The visual quality bar for prose code rendering is high enough to deserve a dedicated pass after a syntax-highlighter dependency choice is made.
- User/team typeahead in the sharing panel ships as a plain ID input. The backend does not yet expose a typeahead-friendly user search endpoint; this is deferred until that endpoint exists or the admin user list is exposed to creators.
- Team member management uses a simple add-by-id input and a `window.prompt` for remove-by-id. A proper member list view requires a `GET /admin/teams/:id/members` endpoint that does not yet exist.

### Dependencies Added

- [x] `react@^18.3.1`, `react-dom@^18.3.1` — UI runtime
- [x] `react-router-dom@^6.26.2` — routing + protected route composition
- [x] `@tanstack/react-query@^5.56.2` — server state / cache / pagination
- [x] `react-hook-form@^7.53.0`, `zod@^3.23.8` — declared per stories (light usage; many forms use plain controlled state)
- [x] `jwt-decode@^4.0.0` — read role/sub from JWT for UI gating
- [x] `tailwindcss@^3.4.13`, `autoprefixer`, `postcss` — styling
- [x] `vite@^6.0.0`, `@vitejs/plugin-react@^4.3.1` — build/dev
- [x] `@testing-library/react@^16.0.1`, `@testing-library/user-event@^14.5.2`, `@testing-library/jest-dom@^6.5.0`, `jsdom@^25.0.1` — component tests

### Developer Notes

- Brand tokens live entirely in `tailwind.config.js`; reskinning the app means editing one file. Avoid reaching for ad-hoc hex values in components.
- All API calls assume the backend is reachable at the same origin or via the dev-server proxy. For deployments, set `VITE_API_URL` at build time.
- The `noValidate` on the login form is intentional — it lets the JS handler surface its own friendlier error text instead of the browser's tooltip.
- When the interaction-service bolt lands, `ContentDetailPage` has a clearly labeled placeholder section ready to be replaced; the layout already accommodates the eventual reactions bar and comments thread.
