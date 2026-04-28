---
stage: implement
bolt: 010-mcp-connection-ux
created: 2026-04-23T14:45:00Z
---

## Implementation Walkthrough: MCP Connection UX

### Summary

Delivers non-technical, OS-agnostic MCP onboarding targeting claude.ai (web) via the
"Add custom connector" dialog. Users generate a named API key in the Atelier UI, receive
a personal MCP URL (`/mcp/<key>`), and paste it once into claude.ai — no file editing,
no OS-specific paths. The MCP server was extended to accept the key from the URL path in
addition to the existing `X-API-Key` header, preserving full backward compatibility.

### Structure Overview

Three areas modified: the MCP server HTTP transport and tool registry, the frontend
feature layer (new `settings/` feature), and the frontend shell (router + nav). A shared
clipboard utility was added. No new npm packages required.

### Completed Work

- [x] `packages/mcp-server/src/transports/http.ts` — `readApiKey` now extracts key from
      `/mcp/<key>` URL path segment; route guard accepts both `/mcp` and `/mcp/*`
- [x] `packages/mcp-server/src/tools/get-connection-config.ts` — new tool returning
      claude.ai URL-path instructions and Claude Desktop config template
- [x] `packages/mcp-server/src/tools/index.ts` — `get_connection_config` registered last
      in the tool registry
- [x] `packages/mcp-server/test/http-transport.test.ts` — new test: path-key acceptance
- [x] `packages/mcp-server/test/server.test.ts` — updated tool count (6→7); new test for
      `get_connection_config` tool
- [x] `apps/frontend/src/shared/utils/clipboard.ts` — copy-to-clipboard with
      `navigator.clipboard` + `execCommand` fallback
- [x] `apps/frontend/src/features/settings/api-keys.ts` — React Query hooks for list,
      create, revoke API key endpoints
- [x] `apps/frontend/src/features/settings/GeneratedKeyModal.tsx` — one-time key display
      with pre-computed personal MCP URL and copy button
- [x] `apps/frontend/src/features/settings/APIKeysPage.tsx` — key list, generate modal,
      revoke confirmation modal
- [x] `apps/frontend/src/features/settings/ConnectPage.tsx` — 4-step claude.ai onboarding
      guide with key selector and URL preview
- [x] `apps/frontend/src/features/settings/APIKeysPage.test.tsx` — 4 tests
- [x] `apps/frontend/src/features/settings/ConnectPage.test.tsx` — 3 tests
- [x] `apps/frontend/src/App.tsx` — routes `/settings/api-keys` and `/settings/connect`
- [x] `apps/frontend/src/shared/components/Layout.tsx` — "Settings" nav group with
      Connect and API Keys links (visible to all authenticated roles)
- [x] `apps/frontend/.env.example` — documents `VITE_MCP_SERVER_URL`

### Key Decisions

- **URL-path key instead of OAuth**: claude.ai's custom connector dialog accepts only a
  URL; it has no UI for custom headers or API keys. Embedding the key in the path
  (`/mcp/<key>`) is the minimal-effort approach that requires no OAuth infrastructure.
- **`X-API-Key` header preserved**: path-based extraction is additive — existing HTTP and
  stdio clients that pass the header continue to work unchanged.
- **Key shown once in `GeneratedKeyModal`**: the raw key is only available in the
  mutation response; the modal captures it immediately and cannot be re-opened, matching
  the backend's security contract (plaintext never stored).
- **ConnectPage shows prefix-only preview**: since the full raw key is gone after the
  modal is dismissed, the Connect page shows a masked preview using the stored prefix.

### Deviations from Plan

- `fullMcpUrl` on the Connect page uses the prefix preview rather than a copy button for
  the full URL (full URL was only available once at generation time). The plan assumed
  the full URL could be copied again; adjusted to guide users to copy it at generation.

### Dependencies Added

- None

### Developer Notes

- `VITE_MCP_SERVER_URL` must be set in production; in local dev it defaults to `''`
  which produces relative-looking URLs — acceptable since local MCP use is advanced.
- The `get_connection_config` tool uses `ctx.frontendBaseUrl` as the server base URL.
  In production, ensure `FRONTEND_BASE_URL` on the MCP server matches the deployed URL.
