# Frontend — Atelier — Content Artifacts Hub

Vite + React + TypeScript SPA. Tailwind theme borrows brand essentials from ezracounseling.com — warm canvas, serif/sans pairing, restrained shadows.

## Prerequisites

- Node.js ≥ 20.10
- pnpm ≥ 9.0
- Backend running on `http://localhost:3000` (see [../backend/README.md](../backend/README.md))

## Run locally

From the **monorepo root**, in three terminals:

```sh
# Terminal 1 — bring up DB + MinIO + run migrations + seed
pnpm dev:up

# Terminal 2 — start the backend (loads .env via dotenv-cli)
pnpm dev:backend

# Terminal 3 — start the frontend
pnpm dev:frontend
```

Then open [http://localhost:5173](http://localhost:5173).

The Vite dev server proxies `/api` and `/s` to `http://localhost:3000`, so no `VITE_API_URL` override is needed for local work.

## Sign-in

| Email                 | Password       | What you can do                                   |
| --------------------- | -------------- | ------------------------------------------------- |
| `admin@local.test`    | `dev-admin`    | Everything — incl. `/admin/users`, `/admin/teams` |
| `creator@local.test`  | `dev-creator`  | Browse + Upload + manage your own sharing         |
| `reviewer@local.test` | `dev-reviewer` | Browse only (Upload + Admin routes are blocked)   |

## Try the flows

1. **Browse** — sign in as any user, land on `/`. Cards are paginated via "Load more".
2. **Upload** — as `creator@local.test`, click **Upload**. Drag a file (≤ 20 MB), fill metadata, watch the progress bar, get redirected to the detail page.
3. **Publish + share** — on a draft you own, click **Publish**, then **Manage access**. Grant a user/team or generate a 1h/24h/7d shareable link and copy it.
4. **Open a shareable link in a private window** — the link redirects through `/s/:token` and lands on the content detail page.
5. **Role gating** — sign in as `reviewer@local.test`. The Upload button and Admin nav disappear; visiting `/upload` or `/admin/*` redirects home.
6. **Admin** — as `admin@local.test`, visit `/admin/users` (search, create, deactivate) and `/admin/teams` (create team, manage members).

## What's deferred (and why you'll see it)

- **Reactions / comments** — `ContentDetailPage` shows a calm "Engagement features arrive in a later release" card. Rendered (not hidden) so the layout doesn't shift when the interaction service ships.
- **Related content** — omitted until the search service ships.
- **Browse search bar** — Browse currently lists the caller's own content via `GET /api/v1/content`. Full corpus search lands with bolt 005-search-service.

## Scripts

| Script            | What it does                                         |
| ----------------- | ---------------------------------------------------- |
| `pnpm dev`        | Vite dev server on port 5173                         |
| `pnpm build`      | Type-check and produce a production build to `dist/` |
| `pnpm preview`    | Serve the built bundle                               |
| `pnpm test`       | Run Vitest once (jsdom env, pinned to local config)  |
| `pnpm test:watch` | Vitest in watch mode                                 |
| `pnpm typecheck`  | `tsc --noEmit` (strict mode)                         |

> The test script is pinned with `--config vitest.config.ts` to avoid being swept into the root Vitest run that uses the `node` environment for backend/package tests.

## Source layout

```text
src/
  App.tsx                     # Providers + router
  main.tsx                    # Bootstrap
  index.css                   # Tailwind layers + .btn-primary / .card / .input / .chip / .label
  test-setup.ts               # In-memory Storage shim (Node 25 / jsdom workaround)
  shared/
    api/client.ts             # Typed fetch wrapper, ApiError, auto bearer token
    auth/auth-context.tsx     # AuthProvider, useAuth, JWT decode + expiry check
    auth/role-route.tsx       # Auth + role guard (preserves redirect target)
    components/               # Layout, PageHeader, EmptyState, Modal, SlideOver
    types.ts                  # Mirrors backend domain types
  features/
    auth/                     # LoginPage + api
    content/                  # BrowsePage, ContentDetailPage, UploadPage, ContentCard, ContentPreview, api
    sharing/                  # SharingPanel slide-over + api
    admin/                    # UsersPage, TeamsPage + api
```

## Configuration

Environment variables are read at build time:

| Variable       | Default                  | When to set                                                     |
| -------------- | ------------------------ | --------------------------------------------------------------- |
| `VITE_API_URL` | (empty — uses dev proxy) | Production builds, or when the backend is on a different origin |

## Environment notes

- **JWT** is stored in `localStorage` and decoded client-side **only for UI gating** (showing/hiding Upload, Admin nav, owner controls). Every authoritative permission check happens on the backend.
- **Brand tokens** live in [tailwind.config.js](tailwind.config.js). Reskinning the app means editing one file — avoid ad-hoc hex values in components.
- **Login form has `noValidate`** intentionally — it lets the JS handler surface friendlier error text instead of the browser's tooltip.
