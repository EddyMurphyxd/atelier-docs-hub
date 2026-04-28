---
stage: plan
bolt: 010-mcp-connection-ux
created: 2026-04-23T10:00:00Z
---

## Implementation Plan: MCP Connection UX

### Objective

Deliver non-technical, OS-agnostic MCP onboarding targeting **claude.ai** (web) users
via the "Add custom connector" flow (Option D3). The approach:

- User generates a named API key in the UI
- A personal MCP URL is constructed: `https://<MCP_SERVER_HOST>/mcp/<rawKey>`
- User copies that URL and pastes it once into claude.ai → Customize → Connectors → +
- No file editing, no OS-specific paths, no OAuth infrastructure required

**Why URL-path key instead of `X-API-Key` header:** claude.ai's custom connector dialog
only accepts a URL — it has no UI for custom headers. Embedding the key in the path
(`/mcp/<key>`) is the minimal-effort way to pass credentials through that dialog.

The existing backend CRUD endpoints and `ApiKey` Prisma model (bolt 006) are already
fully implemented and tested. This bolt is frontend-heavy + one small MCP server change.

---

### Deliverables

**1 — MCP server: path-key transport support** (`packages/mcp-server/src/transports/http.ts`)

- Accept the API key from the URL path `/mcp/<key>` in addition to the existing
  `X-API-Key` header. Path takes precedence when present; header remains for backward
  compatibility with existing stdio/HTTP clients.
- New test case in `packages/mcp-server/test/http-transport.test.ts`

**2 — MCP server: `get_connection_config` tool** (`packages/mcp-server/src/tools/`)

- New tool `get-connection-config.ts` — no input; returns a JSON string describing how
  to connect via claude.ai (URL-path style) and the claude_desktop_config.json (advanced)
- Register in `tools/index.ts`
- Test in `packages/mcp-server/test/server.test.ts`

**3 — Frontend: API key management** (`apps/frontend/src/features/settings/`)

- `api-keys.ts` — React Query hooks: `useApiKeys` (list), `useCreateApiKey` (mutation),
  `useRevokeApiKey` (mutation); wraps `/api/v1/auth/api-keys` using existing `api` client
- `APIKeysPage.tsx` — lists masked keys (label, prefix, dates), "Generate key" button,
  per-key "Revoke" button with confirmation
- `GeneratedKeyModal.tsx` — one-time plaintext display after generation; shows the
  personal MCP URL pre-computed; copy-to-clipboard button; clipboard API with
  `document.execCommand('copy')` fallback; modal cannot be re-opened once dismissed
- Test files: `APIKeysPage.test.tsx`, `GeneratedKeyModal.test.tsx`

**4 — Frontend: Connect page** (`apps/frontend/src/features/settings/`)

- `ConnectPage.tsx` — step-by-step guide targeting claude.ai; key selector populated
  from user's active keys; displays and auto-updates personal MCP URL as key is selected;
  copy button; note that Claude Desktop requires the advanced config (not shown by
  default to keep the page simple)
- `ConnectPage.test.tsx`

**5 — Frontend: Router + nav wiring** (`apps/frontend/src/`)

- `App.tsx`: add routes `/settings/api-keys` and `/settings/connect` under the
  authenticated layout
- `Layout.tsx`: add a "Connect" nav item (visible to all authenticated roles) linking
  to `/settings/connect`; add "API Keys" under a "Settings" group

**6 — Frontend: env var**

- `VITE_MCP_SERVER_URL` added to `apps/frontend/vite.config.ts` env passthrough and
  documented in a new `apps/frontend/.env.example` file

---

### Dependencies

- `001-auth-service`: `useAuth().token` provides the Bearer token; existing `api` client
  sends it automatically ✅
- `006-mcp-server`: `toolRegistry` in `tools/index.ts` is the registration point; HTTP
  transport in `transports/http.ts` is the auth gate to extend ✅
- `007-ai-content-platform-ui`: `App.tsx` router and `Layout.tsx` nav already exist ✅
- No new npm packages — `@tanstack/react-query`, `react-router-dom`, existing UI
  primitives already present

---

### Technical Approach

**URL-path key extraction** (`http.ts`): parse `req.url`, check if pathname matches
`/mcp/<segment>` where the segment looks like an API key (`acp_` prefix or ≥ 8 chars).
Fall back to `X-API-Key` header if no path segment present. Keep `readApiKey` as a pure
function so it stays unit-testable without HTTP fixtures.

**`VITE_MCP_SERVER_URL`**: used in `ConnectPage` and `GeneratedKeyModal` to construct
the personal URL: `${VITE_MCP_SERVER_URL}/mcp/${rawKey}`. Falls back to
`window.location.origin` if unset (works in local dev where frontend and MCP server may
share a proxy).

**Copy-to-clipboard helper**: single shared util at
`apps/frontend/src/shared/utils/clipboard.ts` — tries `navigator.clipboard.writeText`,
falls back to `document.execCommand('copy')` via a temporary textarea.

---

### Acceptance Criteria

- [ ] User can generate a named API key; plaintext and personal MCP URL shown once with
      copy button; modal cannot be re-opened
- [ ] Key list shows label, prefix, creation date, last-used date, revoke button
- [ ] Revoking a key immediately removes it from the list; MCP calls with that key
      return 401
- [ ] Connect page renders step-by-step guide; personal MCP URL updates when a different
      key is selected from the dropdown
- [ ] Copy button works; fallback copy works when `navigator.clipboard` unavailable
- [ ] MCP server accepts key from URL path `/mcp/<key>` and routes correctly
- [ ] `get_connection_config` tool returns a valid JSON config string including both the
      claude.ai URL-path style and the advanced claude_desktop_config.json snippet
- [ ] All new tests passing; overall coverage > 50%

### Implementation Order

1 - MCP server path-key transport change + test
2 - `get_connection_config` tool + test
3 - `api-keys.ts` hooks
4 - `APIKeysPage` + `GeneratedKeyModal` + tests
5 - `ConnectPage` + test
6 - Router + nav wiring
7 - `.env.example` + `vite.config.ts` env passthrough
