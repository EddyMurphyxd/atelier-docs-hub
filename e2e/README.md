# E2E Harness

## What this is

A scenario-isolated test harness for AI-driven end-to-end testing. Each scenario gets its own
Postgres schema (`scenario_<uuid>`) and MinIO bucket (`ai-content-dev-<uuid>`) so concurrent
runs cannot pollute each other.

## Surface

```ts
import { setupScenario } from './harness';

const scenario = await setupScenario({ name: 'creator-publishes-image' });
try {
  await scenario.api.request('/v1/auth/login', { method: 'POST', body: ... });
  scenario.setClock(new Date('2026-04-20T12:00:00Z'));
  const mcp = await scenario.spawnMcp();
  mcp.send({ jsonrpc: '2.0', method: 'tools/list', id: 1 });
  await mcp.close();
} finally {
  await scenario.teardown();
}
```

## What `setupScenario` does

1. Creates Postgres schema `scenario_<uuid>`
2. Runs `prisma migrate deploy` against that schema
3. Creates MinIO bucket `ai-content-dev-<uuid>`
4. Returns a Prisma client + API client + MCP spawner bound to those resources

## What `teardown` does

1. Disconnects Prisma
2. Drops the Postgres schema (CASCADE)
3. Empties + deletes the MinIO bucket
4. Restores `Date.now`

## Running

```bash
pnpm test:e2e:ai
```

Reports land in `e2e/reports/<run-id>/`.

## Notes for the AI test agent

- One scenario per test. Always `await scenario.teardown()` in `finally`.
- `setClock` only freezes JS-side `Date.now`; SQL `now()` is not frozen.
- `spawnMcp` returns when the subprocess is started — your assertions must wait for the JSON-RPC
  response on stdout.
