# Atelier — Content Artifacts Hub: Engineering Writeup

**Author:** Vi-Kai Vladyslav Fanh
**Date:** 2026-04-26
**Deliverable:** MCP Server — exposing platform capabilities to CoPilot / ChatGPT Enterprise / Claude (production-ready application)

---

## 1. What I built and why

Atelier is a **production-ready internal platform** for publishing, browsing, reviewing, and sharing AI-generated content (images, text, documents, code) among internal teams, paired with a first-class **MCP server** that exposes the same capabilities to external AI clients (Claude.ai, Claude Desktop, CoPilot, ChatGPT Enterprise). Deployed end-to-end on AWS with one command — not a sandbox or proof-of-concept.

**[▶ Watch the demo on Loom](https://www.loom.com/share/529ee403917d4ab09193a7855cf2a070)**

### Surfaces shipped

| Surface                                  | What it does                                                                                                                                                                     | Why it exists                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Web SPA** (Vite + React)               | Login, browse, content detail with preview, upload, sharing, admin, reactions/comments, conversational `/search` page, API-key generation, "Connect" page                        | Anchor product so MCP isn't the only audience; internal humans need a native UI                         |
| **Hono REST API**                        | Auth (RS256 JWT), content CRUD, S3 pre-signed URLs, RBAC + ACL, comments/reactions, hybrid search, conversational search, AI analysis status, API-key CRUD + exchange            | Single source of truth for business logic; MCP server delegates to it rather than duplicating rules     |
| **MCP server** (stdio + streamable-HTTP) | 9 tools: `conversational_search`, `search_content`, `list_content`, `get_content`, `describe_content`, `get_link`, `publish_content`, `update_metadata`, `get_connection_config` | The headline deliverable — production-shaped MCP integration validated against three real clients (Claude.ai, Claude Desktop, CoPilot) |
| **AI analysis pipeline**                 | pg-boss queue → Bedrock Claude Sonnet 4 multimodal → JSON `{description, tags, suggestedTitle}` per item                                                                         | Demonstrates LLM "scan-and-describe" pattern that translates directly to coaching-content tagging       |
| **Conversational search**                | Bedrock Claude parses NL query → structured filters → hybrid pg_trgm + pgvector ranking                                                                                          | Demonstrates a non-toy LLM-in-the-loop flow with graceful fallback                                      |

### Why this shape

- **Production-ready, not a prototype.** This is a real, deployable application — not a throwaway proof-of-concept. Every surface (auth, access control, blob handling, deployment, observability) is implemented end-to-end against real infrastructure (AWS RDS, S3, Bedrock, ECS Fargate) and validated against three real MCP clients. Building only an MCP server with a fake backend would prove nothing about real integration constraints; we built the whole platform precisely so MCP has a real system to expose.
- **DDD-shaped backend** ([apps/backend/src/domain/](apps/backend/src/domain/), [apps/backend/src/application/](apps/backend/src/application/), [apps/backend/src/infrastructure/](apps/backend/src/infrastructure/)) keeps business rules out of HTTP handlers and lets the MCP server reuse them via the REST API rather than reaching into the DB.
- **MCP server delegates to the REST API**, never to the DB directly ([packages/mcp-server/src/backend/client.ts](packages/mcp-server/src/backend/client.ts)). One enforcement path = one place where access control, validation, and rate limits live.
- **Specsmd/AIDLC drove the work** — 72 stories across 18 bolts, machine-readable plans in [.specsmd/aidlc/memory-bank/](.specsmd/aidlc/memory-bank/). Every shipped surface traces back to a generated requirement, with explicit acceptance criteria — the same level of rigor expected of a production engagement.

---

## 2. What I chose **not** to build, and why

The application is production-ready in shape and depth, but two scope decisions were made deliberately to keep the first release tight and defensible. Both have a clear path to follow-up work, and neither blocks production use today:

### a) Nightly content-similarity ranking job

**Status:** Not shipped. Ranking model exists, ingestion does not.

The schema, pgvector extension, and hybrid search SQL are all wired up — `conversational_search` already blends pg_trgm + pgvector cosine similarity, and the upload pipeline reserves space for embeddings. **What we skipped is the nightly EventBridge → Lambda → Bedrock Titan-V2 ingest job** that would populate `content_embeddings` for every item. Today that table is empty in production; ranking falls through to text-only relevance.

**Reason:** Scope. The hybrid-search code path is the hard part and is done; standing up a dedicated EventBridge + Lambda pipeline for what is effectively a `for-each-row` job is an unnecessary infra commitment when the existing pg-boss queue already runs in production and can host the same work. The fallback is graceful (`ConversationalSearchService.search()` already catches and falls back to `textSearch`, see [apps/backend/src/domain/search/conversational/conversational-search.service.ts:50-66](apps/backend/src/domain/search/conversational/conversational-search.service.ts#L50-L66)), so the user-visible feature degrades cleanly while the embedding pipeline is being added.

**To revisit:** Either wire up an EventBridge-triggered Lambda or — cheaper and more pragmatic — re-use the existing pg-boss queue that already powers analysis ([apps/backend/src/infrastructure/analysis/bedrock/bedrock-analysis.worker.ts](apps/backend/src/infrastructure/analysis/bedrock/bedrock-analysis.worker.ts)) and just enqueue an `embed_content` job alongside `analyse_content` on upload.

### b) File upload through MCP client (`upload_content` tool)

**Status:** Tool spec'd in bolt 012, implementation deferred. Only **metadata-level** publishing (`publish_content`) is exposed today.

**Reason:** Security and compliance. Streaming a base64-encoded file through an external AI client (Claude.ai connector, CoPilot) means the file traverses the AI vendor's infrastructure. For internal AI-generated content this is _probably_ fine; for the original Cai coaching use case (potentially GDPR special-category data) it is **definitely not** fine without DPAs and a clear data-flow review. Shipping a tool that looks innocent but creates a compliance trap is the kind of thing a production application explicitly does not do.

The bolt left the implementation note in place (`Buffer.from(content, 'base64')` → Blob → FormData → POST, with a 1.4 MB pre-decode size guard) so it can be picked up quickly when the threat model is settled. The right next step is probably a **pre-signed-URL handshake**: MCP returns an upload URL, the client uploads directly to S3, then a second tool call finalises metadata — taking the AI vendor out of the data path entirely.

---

## 3. Architecture overview

```
                  ┌──────────────────────────────────┐
                  │ Cloudflare Workers (HTTPS edge)  │
                  │  - atelier-artihub.* → ALB :80   │
                  │  - arthub-mcp.*      → ALB /mcp  │
                  └───────────────┬──────────────────┘
                                  │ HTTP (private)
                  ┌───────────────▼──────────────────┐
                  │ AWS ALB (path-based routing)     │
                  └───┬──────────────┬───────────┬───┘
                      │              │           │
                /api,/auth,/s    /mcp,/mcp/*    /*
                      │              │           │
                ┌─────▼─────┐  ┌─────▼─────┐ ┌──▼──────┐
                │ Backend   │  │ MCP       │ │ Frontend│
                │ (Hono)    │◄─│ server    │ │ (nginx) │
                │ ECS Task  │  │ ECS Task  │ │ ECS Task│
                └─────┬─────┘  └───────────┘ └─────────┘
                      │
        ┌─────────────┼──────────────────────────┐
        │             │                          │
   ┌────▼──┐     ┌────▼─────┐               ┌────▼──────┐
   │ RDS   │     │ S3       │               │ Bedrock   │
   │ PG16  │     │ (private)│               │ Claude    │
   │+vector│     │ pre-signed│               │ Sonnet 4  │
   │+trgm  │     │  URLs    │               │ + Titan   │
   │+pgboss│     └──────────┘               └───────────┘
   └───────┘
```

### Components

| Component                                                                        | Role                                                                                                  | Pros                                                                                                                                                                                                                               | Cons                                                                                                                                             |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Hono backend** ([apps/backend/](apps/backend/))                                | DDD-layered REST API; single source of truth for auth + access rules                                  | Tiny runtime, edge-compatible, fast cold start; layered architecture keeps tests cheap                                                                                                                                             | Hono ecosystem smaller than Express/Fastify; some middleware self-rolled                                                                         |
| **MCP server** ([packages/mcp-server/](packages/mcp-server/))                    | Stateless tool host, dual transport (stdio + streamable-HTTP)                                         | Per-request `McpServer` instance avoids cross-tenant state leakage; same code runs in Claude Desktop and on Fargate                                                                                                                | Per-request server construction has a small overhead; mitigated by token-bucket rate limiting                                                    |
| **PostgreSQL 16**                                                                | Metadata, ACL, comments, embeddings (`pgvector`), full-text (`pg_trgm`), job queue (`pg-boss`)        | One DB does everything → no Kafka/Redis/Qdrant infra; pgvector is enough at MVP scale; cheap                                                                                                                                       | Vertical scaling ceiling; pg-boss not as featureful as SQS for fan-out                                                                           |
| **S3 (private)**                                                                 | BLOB storage; pre-signed URLs only                                                                    | No size ceiling; CORS-friendly for direct uploads; versioning + checksums for blob integrity; same SDK in local (MinIO) and prod (AWS)                                                                                             | Pre-signed URL TTL juggling; no public bucket policy means even debugging needs auth                                                             |
| **RDS PostgreSQL 16**                                                            | Managed relational DB in a private subnet; pgvector + pg_trgm extensions enabled via Prisma migration | Fully managed patching, automated backups, Multi-AZ failover available; pgvector ships with RDS PG16 — no external vector store needed; pg_trgm gives sub-500 ms full-text at 100 k rows                                           | t4g.micro has a vertical ceiling; pg-boss job queue runs on the same host — less isolation than SQS                                              |
| **Bedrock (Claude Sonnet 4)**                                                    | Multimodal content analysis + NL query parsing                                                        | In-VPC — data never leaves AWS; multimodal handles images, PDFs, and text in one prompt; pay-per-token, no idle cost                                                                                                               | Region-locked (`us-east-1`); per-token cost non-trivial at scale; p95 cold-call latency variable (~1–3 s)                                        |
| **Cloudflare Worker proxy**                                                      | HTTPS terminator + reverse proxy → ALB                                                                | claude.ai/CoPilot/ChatGPT Enterprise require HTTPS; Worker URL is stable across ALB restarts — zero client reconfiguration on redeploy; two separate Workers (UI + MCP) isolate rate-limit budgets                                 | One extra network hop; Cloudflare free-tier Worker limits apply; a real domain + ACM cert would eliminate this entirely                          |
| **ECS Fargate**                                                                  | Backend, MCP, frontend each as their own service; tasks run persistently (not on-demand)              | **No cold-start penalty** — tasks are always-warm; rolling deployments with zero downtime; per-task CPU/memory tuning without cluster sizing; no patching or AMI management; `--force-new-deployment` makes a redeploy a one-liner | Pricier than Lambda at very low traffic; cold _deploy_ (first task placement) still takes ~3–5 min; idle tasks cost even when throughput is zero |
| **Terraform** ([infra/terraform/](infra/terraform/)) + **deploy.sh**             | One-command IaC + image build + migrate + seed                                                        | `./infra/deploy.sh` is end-to-end; idempotent                                                                                                                                                                                      | Deploy script does too much — would split into stages for production                                                                             |
| **Specsmd / AIDLC** ([.specsmd/aidlc/memory-bank/](.specsmd/aidlc/memory-bank/)) | Story-driven planning: intents → units → bolts → stories                                              | Forces explicit acceptance criteria before code; bolts are self-contained PR-sized units; gives a paper trail from requirement → implementation suitable for production review                                                     | Heavyweight up front; pays back across multi-surface delivery                                                                                    |

---

## 4. How the MCP integration works

### Transport

Two transports, same `buildServer()` factory ([packages/mcp-server/src/server.ts](packages/mcp-server/src/server.ts)):

- **stdio** — Claude Desktop runs the MCP server as a child process, talks JSON-RPC over stdin/stdout. Used during local dev. ([packages/mcp-server/src/transports/stdio.ts](packages/mcp-server/src/transports/stdio.ts))
- **streamable-HTTP** — Production. Stateless POST to `/mcp` (or `/mcp/<api-key>` for clients that can't send custom headers). Per-request MCP server instance + per-request `StreamableHTTPServerTransport` so nothing leaks between tenants. ([packages/mcp-server/src/transports/http.ts:103-113](packages/mcp-server/src/transports/http.ts#L103-L113))

### Authentication

API keys, not JWTs. Two ways the MCP transport picks one up ([packages/mcp-server/src/transports/http.ts:116-127](packages/mcp-server/src/transports/http.ts#L116-L127)):

1. `X-API-Key` header (Claude Desktop, CoPilot)
2. `/mcp/<key>` URL path (claude.ai connector — no custom-header support)

Inside the MCP server, the API key is exchanged for a short-lived JWT against `POST /api/v1/auth/api-key/exchange`, cached in-process keyed by SHA-256 hash, and reused until ~60 s before expiry ([packages/mcp-server/src/backend/client.ts:45-57](packages/mcp-server/src/backend/client.ts#L45-L57)). 401s invalidate the cache and trigger a re-exchange.

### Tool surface

Registered in deliberate order so the LLM prefers read-before-write ([packages/mcp-server/src/tools/index.ts:16-26](packages/mcp-server/src/tools/index.ts#L16-L26)):

```
conversational_search   → NL query → ranked, access-filtered results
search_content          → keyword search (legacy / cheap path)
list_content            → cursor-paginated browse
get_content             → single item by ID
describe_content        → AI-generated description, tags, suggested title
get_link                → pre-signed S3 URL (time-limited)
publish_content         → metadata-only publish (no blob upload yet — see §2)
update_metadata         → patch title/tags/description
get_connection_config   → diagnostic: returns the current connector config
```

Errors are wrapped to LLM-friendly prose, not stack traces ([packages/mcp-server/src/tools/describe-content.ts:23-31](packages/mcp-server/src/tools/describe-content.ts#L23-L31)) — "You do not have access to this content item" beats a raw 403.

### Rate limiting

In-memory token-bucket per API key on the HTTP transport. Crude but effective for a single-Fargate-task setup; would be moved to Redis the moment we run >1 MCP task.

---

## 5. Where and why LLM capabilities are used

Three surfaces, each with a clear "why this and not a regex".

### 5.1 Document scan / analysis

**Where:** [apps/backend/src/infrastructure/analysis/bedrock/bedrock-analysis.worker.ts](apps/backend/src/infrastructure/analysis/bedrock/bedrock-analysis.worker.ts)
**Trigger:** pg-boss job enqueued on every upload.
**Model:** Claude Sonnet 4 via Bedrock (`us.anthropic.claude-sonnet-4-6`), multimodal — handles images, PDFs, and text in the same prompt.
**Output:** Strict JSON `{description, tags[3-7], suggestedTitle}`.

**Why LLM:** Tag extraction from heterogeneous content (a Python file, a logo PNG, a strategy PDF) is exactly what a multimodal LLM is good at and what no rule-based system handles. The output feeds:

- The "Summary" section on the content detail page (renamed from "AI Brief Analysis" with a "may contain mistakes" disclaimer per the non-technical-viewer UX bolt).
- The MCP `describe_content` tool — letting Claude in conversation summarise a piece of content without the user pulling the file.
- Upload-form pre-fill so creators don't re-type tags.

### 5.2 Conversational search — NL → structured filters

**Where:** [apps/backend/src/domain/search/conversational/conversational-search.service.ts](apps/backend/src/domain/search/conversational/conversational-search.service.ts) + Bedrock LLM port.
**Model:** Claude via Bedrock (configurable via `BEDROCK_SEARCH_MODEL`).
**Flow:** User query + last few turns → LLM extracts `{keywords, contentType, authorName, tags, dateRange}` → repository runs hybrid pg_trgm + pgvector search → ranked, access-filtered results.

**Why LLM:** "show me python scripts uploaded last week by the ML team" decomposes cleanly into structured filters but only with intent understanding. We pass the user query as `user` role only — never injected into the system prompt — so prompt-injection risk is bounded.

**Fallback:** If Bedrock is unavailable or throws, the service catches and degrades to plain pg_trgm text search with an explicit `fallback: true` flag and a user-facing "AI unavailable" notice. The search page stays usable.

### 5.3 Tag-aware ranking (partial)

**Where:** Hybrid SQL in [apps/backend/src/infrastructure/search/repositories/prisma-conversational-search.repository.ts](apps/backend/src/infrastructure/search/repositories/prisma-conversational-search.repository.ts).

The hybrid score combines pg_trgm relevance with pgvector cosine similarity over `content_embeddings`. The vector half is the part that needs the nightly embedding job we deferred (§2). The text half works today.

---

## 6. Deployment approach

### One command, end-to-end

```bash
export TF_VAR_db_password="..."
./infra/deploy.sh
```

The script ([infra/deploy.sh](infra/deploy.sh)):

1. Reads RS256 keypair from `.dev/keys/` (generated locally so prod and dev share JWT format).
2. Targeted Terraform apply for **ECR repos only** — so we have somewhere to push images.
3. Builds & pushes Docker images for `backend` + `mcp-server` (linux/amd64, via buildx).
4. Full Terraform apply: VPC, subnets, NAT, RDS PG16 with pgvector + pg_trgm, private S3 + CORS, ALB with path-based listener rules, ECS cluster + 3 Fargate services, Secrets Manager for JWT keys.
5. Builds & pushes the **frontend image with `VITE_MCP_SERVER_URL` baked in** (defaults to the Cloudflare Worker URL).
6. Re-applies Terraform with the real frontend tag.
7. Runs Prisma migrations as a one-off ECS task (loads `pg_trgm` + `vector` extensions inside the migration).
8. Runs the seed task (idempotent).
9. Forces rolling deploys for all three services.
10. Prints the public URLs + seed credentials + MCP connector URL.

### Modes

| Flag                | When                                                    |
| ------------------- | ------------------------------------------------------- |
| `./infra/deploy.sh` | First deploy; any backend/MCP/schema change             |
| `--frontend-only`   | UI-only changes; rebakes `VITE_MCP_SERVER_URL` (~2 min) |
| `--migrate-only`    | New Prisma migration merged                             |
| `--destroy`         | Tear down                                               |

### HTTPS via Cloudflare Worker

Custom MCP connectors on **claude.ai, CoPilot, and ChatGPT Enterprise all require HTTPS**, but issuing an ACM cert needs a domain. Workaround: a Cloudflare Worker reverse-proxies `https://arthub-mcp.vladislav-fang.workers.dev/mcp*` → `http://<ALB-DNS>/mcp*`. The Worker URL is stable across container restarts, so it gets baked into the frontend bundle once at build time. A second Worker (`atelier-artihub.*`) does the same for the rest of the app, isolating MCP rate-limit budget from browser traffic.

This is a deliberate, low-cost workaround that delivers **real connector integration** without a domain purchase being part of this engagement. The first action on a customer-owned environment is to bring an org-owned domain + ACM cert and drop the Workers — see §7 (Infra → Dynamic host / domain setup) for the exact steps.

### Secrets

JWT keys live in Secrets Manager, injected as ECS task env vars. DB password is a Terraform input, also stored in Secrets Manager. No secrets in the repo (`.dev/keys/` is gitignored and only used as a local-dev convenience seeded into Terraform on first deploy).

### State

Terraform state in S3 (`ai-content-tfstate-<account>`) with versioning enabled. No DynamoDB locking yet — single-operator deploy assumed.

---

## 7. What I'd do next

### UX

**Richer tag and category search**

The current browse + search surfaces treat tags as free-text strings. Searching by `tag:react` or filtering "show me everything in the ML team's project" requires jumping to conversational search. The quick win is a tag facet panel beside the browse list (already a Should-priority story in the backlog) and a structured filter bar — `type / team / project / tag` — that feeds the existing hybrid search endpoint without requiring a natural-language round-trip through Bedrock. Next step would be a first-class `Project` entity: content can belong to a project, and the sidebar lets you browse by project or team in one click.

**Content categorization by team and project**

Right now, content is scoped by _access_ (team membership + explicit grants) but not by _meaning_. A `Project` model sitting between `Team` and `Content` would let creators organize output, and the browse page could default to "my projects" instead of "all content I can see" — a much more natural entry point for non-technical viewers who don't know search exists.

**Content editing and deletion by the author**

Content records are immutable today — creators can update metadata (title, tags, description) but cannot replace the file or delete the item. The missing operations are:

- `PATCH /api/v1/content/:id/file` — re-upload a new version of the blob; triggers a fresh analysis job; preserves the existing reactions and comments.
- `DELETE /api/v1/content/:id` — hard-delete the record, the S3 object, and all associated ACL rows, reactions, comments, and analysis results. Restricted to the author and admins; guarded by an explicit confirmation in the UI.

Both should propagate to the MCP surface as `replace_content` and `delete_content` tools, and both need cascade rules in the Prisma schema (most of which are already there via `onDelete: Cascade` on child relations).

**Re-implementing `upload_content` MCP tool (properly)**

The bolt 012 spec punted on this for security reasons (base64 payload traverses AI-vendor infrastructure). The right implementation is a two-step handshake:

1. MCP client calls `request_upload` → server issues a short-lived S3 pre-signed PUT URL.
2. Client uploads directly to S3 (AI vendor never touches the bytes).
3. Client calls `confirm_upload(uploadId, metadata)` → server finalises the content record and enqueues analysis.

This keeps the AI vendor entirely out of the data path. Step 2 may not be possible from all MCP host environments today (some sandbox outbound HTTP), so the spec needs to test that constraint per client before shipping.

---

### DevEx

**Full local stack in Docker Compose (no cloud credentials needed)**

The current `docker-compose.yml` boots Postgres + MinIO but not the backend, frontend, or MCP server — those need two separate terminals and a `.env` with live AWS credentials for Bedrock. The gap makes onboarding slow and CI fragile. The target is a single `docker compose up` that starts all five services (Postgres, MinIO, backend, MCP server, frontend) with the Bedrock mock injected by default. The Bedrock mock already exists (`packages/ai-clients/`) and returns deterministic vectors; it just needs to be wired into the Compose service definitions and toggled via `BEDROCK_MOCK=true`.

**Point a local service at the preprod environment**

Conversely, when working on a single surface (e.g. the MCP server) it's wasteful to run everything locally. The target pattern: run only the service under development (`pnpm dev:mcp`), but point `BACKEND_BASE_URL` at a stable preprod deployment. This requires:

- A live preprod env (see Infra below).
- CORS configured on the preprod ALB to accept localhost origins.
- A `.env.preprod` file that points to preprod URLs but uses local JWT keys for the dev user.

This keeps the dev loop fast without full local overhead.

---

### Infra

**Revisit Lambdas for cost-effectiveness at low traffic**

Fargate is the right choice for the MCP server and backend today because both need always-warm responses (no cold-start on an LLM tool call). But the nightly embedding job (once built) is a perfect Lambda candidate — it runs once per 24 h, needs no warm state, and charges only for the ~30 s it actually runs. Similarly, Prisma migrations run as a one-off ECS task today; that could be a Lambda invoked by the deploy script instead. The rule of thumb: **persistent, latency-sensitive → Fargate; bursty or scheduled → Lambda**.

**Dynamic host / domain setup**

The Cloudflare Worker HTTPS proxy is a workaround for not owning a domain. The clean replacement is:

- Register a domain (or use an org-owned subdomain).
- Provision an ACM cert via Terraform (`aws_acm_certificate` + DNS validation).
- Attach an HTTPS listener to the ALB.
- Drop both Cloudflare Workers entirely.

This also removes the `VITE_MCP_SERVER_URL` bake-in concern — the MCP URL becomes a predictable `https://mcp.yourdomain.com/mcp` regardless of deploy.

**Preprod environment**

There is no preprod today — changes go straight from local to prod. The minimum viable preprod is a second Terraform workspace (`terraform workspace new preprod`) with its own VPC, RDS, and ECS cluster, sharing the same ECR repos with a `preprod` image tag. A GitHub Actions workflow would promote a commit from `main` to preprod on merge, and to prod on a manual approval gate. This unblocks the DevEx item above and makes the MCP connector testable against a real HTTPS endpoint without touching production data.
