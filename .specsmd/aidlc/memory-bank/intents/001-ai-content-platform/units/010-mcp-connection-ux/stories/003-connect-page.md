---
id: 003-connect-page
unit: 010-mcp-connection-ux
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-23T00:00:00Z
assigned_bolt: 010-mcp-connection-ux
implemented: false
---

# Story: 003-connect-page

## User Story

**As a** creator or reviewer who wants to use Claude Desktop with the platform
**I want** a dedicated "Connect" page that explains how to configure my MCP client
**So that** I can set up the connection without needing to ask an engineer

## Acceptance Criteria

- [ ] **Given** I navigate to Settings → Connect to AI Assistants, **When** the page loads, **Then** I see a step-by-step guide covering: (1) generate an API key, (2) install config, (3) restart Claude Desktop
- [ ] **Given** I have at least one API key, **When** I select it from a dropdown on the Connect page, **Then** the config snippet updates to include that key
- [ ] **Given** I have no API keys, **When** the page loads, **Then** I see a prompt "Generate an API key first" with a link to the API Keys page
- [ ] **Given** the page is loaded, **When** I view the config section, **Then** I see both HTTP (prod) and stdio (local dev) config examples, clearly labelled
- [ ] **Given** the server URL is set via env var `VITE_MCP_SERVER_URL`, **When** the snippet renders, **Then** the correct URL is interpolated automatically

## Technical Notes

- New route: `/settings/connect` accessible to all authenticated roles
- `VITE_MCP_SERVER_URL` exposed to Vite frontend at build time (or fetched from a `/api/v1/config` public endpoint)
- HTTP config example:
  ```json
  {
    "mcpServers": {
      "ai-content-platform": {
        "type": "http",
        "url": "https://<MCP_SERVER_URL>/mcp",
        "headers": { "x-api-key": "<YOUR_API_KEY>" }
      }
    }
  }
  ```
- stdio config example (for local dev):
  ```json
  {
    "mcpServers": {
      "ai-content-platform": {
        "command": "node",
        "args": ["path/to/mcp-server/dist/index.js"],
        "env": { "API_KEY": "<YOUR_API_KEY>", "BACKEND_URL": "http://localhost:3000" }
      }
    }
  }
  ```
- Key dropdown lists user's existing keys by name; user selects which key to embed in snippet

## Dependencies

### Requires
- 001-generate-api-key (to have keys to select)
- 006-api-key-backend (`GET /api/v1/api-keys` to populate dropdown)

### Enables
- 004-copy-config-snippet (snippet must exist to copy)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| `VITE_MCP_SERVER_URL` not set | Show placeholder `<MCP_SERVER_URL>` in snippet; show env config warning in dev |
| User navigates away and back | Selected key selection is not persisted (stateless page) |

## Out of Scope

- ChatGPT Enterprise / CoPilot config format (future bolt)
- QR code for mobile (future)
