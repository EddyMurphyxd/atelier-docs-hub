---
id: 005-ai-e2e-harness
unit: 008-dev-environment
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 008-dev-environment
implemented: true
---

# Story: 005-ai-e2e-harness

## User Story

**As an** AI E2E test agent
**I want** a deterministic, isolated test harness with explicit setup/teardown hooks
**So that** I can autonomously author, run, and assert E2E scenarios without flakes from shared state

## Acceptance Criteria

- [ ] **Given** the AI agent calls `harness.setupScenario(name)`, **When** it begins, **Then** a fresh database schema and a fresh MinIO bucket scoped to that scenario are provisioned
- [ ] **Given** a scenario completes (pass or fail), **When** `harness.teardown()` runs, **Then** all scenario-scoped state (schema, bucket, processes) is removed
- [ ] **Given** a scenario is running, **When** the harness queries the system clock, **Then** it returns a deterministic time the agent can advance via `harness.setClock(date)`
- [ ] **Given** the agent runs `pnpm test:e2e:ai`, **When** the run finishes, **Then** a structured JSON report is produced (per-scenario pass/fail + LLM-as-judge UX score)
- [ ] **Given** Playwright is configured, **When** the agent drives the UI, **Then** screenshots + traces are captured on failure for the agent to inspect
- [ ] **Given** the agent drives the MCP server, **When** it spawns it, **Then** the harness provides a stdio client wrapper exposing all 7 tools

## Technical Notes

- Harness module: `e2e/harness.ts` exposing `setupScenario / teardown / setClock / api / ui / mcp / db`
- DB isolation: per-scenario PostgreSQL schema (`scenario_<uuid>`) — fast vs full DB resets
- MinIO isolation: per-scenario bucket (`ai-content-dev-<uuid>`)
- Deterministic clock: injected via DI into all date-using services (for nightly embedding triggers, link expiry, etc.)
- MCP wrapper: spawns `mcp-server` as subprocess with `MCP_TRANSPORT=stdio`, exposes typed `callTool(name, args)`
- LLM-as-judge: hits Bedrock Claude (or local model in CI) with screenshot + scenario intent → returns 1–5 score + rationale
- Reports written to `e2e/reports/<run-id>/{summary.json,scenario-*.json,screenshots/}`

## Dependencies

### Requires
- 001-docker-compose-stack
- 002-seed-data
- 003-bedrock-mock
- 004-dev-scripts
- 002-content-service, 003-access-service, 004-interaction-service, 005-search-service, 006-mcp-server, 007-ai-content-platform-ui (all surfaces the agent drives)

### Enables
- Agentic verification (NFR-Testing) for every other unit

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Scenario crashes mid-run | Teardown still runs (try/finally); orphan schemas cleaned by next start |
| Concurrent scenarios | Per-scenario UUID prevents collision; harness supports parallel runs |
| LLM-as-judge unavailable | Scenario marked "pass (judge skipped)" rather than failing |
| MCP subprocess hangs | Killed after configurable timeout (default 30s) |

## Out of Scope

- Cloud-hosted E2E (handled in operations phase via the same harness pointed at staging)
- Visual regression diffing (LLM-as-judge replaces it for v1)
- Load testing (different harness)
