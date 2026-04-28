# Atelier — Content Artifacts Hub

Internal platform for publishing, browsing, reviewing, and sharing AI-generated content (images, text, documents, code) among internal teams. Includes an MCP server so AI clients (Claude Desktop, CoPilot, ChatGPT Enterprise) can author and search content via natural language.

## Quick start (local dev)

Prerequisites:

- Node 20.10+
- pnpm 9+
- Docker (Desktop or OrbStack)

```bash
pnpm install
pnpm dev:up
```

That single command:

1. Bootstraps `.env` (from `.env.example`) and generates an RS256 keypair to `.dev/keys/`
2. Generates binary fixtures (PNG, PDF) if missing
3. Starts Postgres (`pgvector` + `pg_trgm`) and MinIO via Docker Compose
4. Applies Prisma migrations
5. Seeds 3 users, 2 teams, 5 sample content items
6. Prints login credentials

Then start the backend and frontend in **two separate terminals**:

```bash
# Terminal 1 — Hono API on http://localhost:3000
pnpm dev:backend

# Terminal 2 — Vite dev server on http://localhost:5173
pnpm dev:frontend
```

Open `http://localhost:5173` and sign in with one of the seeded accounts below. The Vite dev server proxies `/api` and `/s` to the backend, so no extra config is needed.

> Both convenience scripts are run from the repo root. `dev:backend` loads the root `.env` via `dotenv-cli` so the backend's auth/db/S3 config is picked up — invoking `pnpm --filter @ai-content/backend dev` directly skips that step and the backend will fail to start.

### What works today

| Bolt            | Surface                                                      | Status      |
| --------------- | ------------------------------------------------------------ | ----------- |
| 001 / 002 / 003 | Auth, Content, Access (REST API)                             | ✅ complete |
| 007             | Frontend SPA (login, browse, detail, upload, sharing, admin) | ✅ complete |
| 008             | Local dev stack (Docker, seed, fixtures)                     | ✅ complete |
| 004             | Reactions / comments                                         | ✅ complete |
| 005             | Search-driven browse + related content                       | ✅ complete |
| 006             | MCP server (stdio + HTTP, `get_link` tool)                   | ✅ complete |
| ops             | AWS ECS Fargate + RDS + S3 deployment                        | ✅ complete |

## Scripts

| Script              | What it does                                    |
| ------------------- | ----------------------------------------------- |
| `pnpm dev:up`       | Boot Docker stack + migrate + seed (idempotent) |
| `pnpm dev:backend`  | Start the Hono API with `.env` loaded           |
| `pnpm dev:frontend` | Start the Vite dev server                       |
| `pnpm dev:down`     | Stop containers (volumes preserved)             |
| `pnpm dev:reset`    | Stop + delete volumes + rebuild                 |
| `pnpm dev:logs`     | Tail Docker logs                                |
| `pnpm db:migrate`   | Apply Prisma migrations                         |
| `pnpm db:seed`      | Run seed (idempotent)                           |
| `pnpm db:reset`     | Drop + recreate DB schema                       |
| `pnpm test`         | Run Vitest unit + integration suite             |
| `pnpm test:e2e:ai`  | Run AI-driven E2E scenarios via the harness     |
| `pnpm lint`         | ESLint over the monorepo                        |
| `pnpm format`       | Prettier over the monorepo                      |

## Repository layout

```text
apps/
  backend/              # Hono REST API (built in unit 001-005)
  frontend/             # Vite + React SPA (built in unit 007)
  mcp-server/           # MCP server (stdio + HTTP) (built in unit 006)
packages/
  db/                   # Prisma schema + migrations
  ai-clients/           # Bedrock factory + deterministic mock
  seed/                 # Idempotent seed script
e2e/
  harness.ts            # Per-scenario isolation for AI test agent
  fixtures/             # Sample BLOBs used by seed + scenarios
docker-compose.yml      # Postgres + MinIO
docker/postgres/init.sql
scripts/
  bootstrap.ts          # .env + keypair + fixtures
  generate-binary-fixtures.ts
  print-credentials.cjs
.env.example
```

## Local credentials

| Email                 | Password       | Role     |
| --------------------- | -------------- | -------- |
| `admin@local.test`    | `dev-admin`    | Admin    |
| `creator@local.test`  | `dev-creator`  | Creator  |
| `reviewer@local.test` | `dev-reviewer` | Reviewer |

## Service URLs (local)

- Postgres — `localhost:5432` (`aicontent` / `aicontent_dev`)
- MinIO API — `http://localhost:9000` (S3-compatible)
- MinIO console — `http://localhost:9001` (`minioadmin` / `minioadmin`)
- Backend API — `http://localhost:3000` (started by `apps/backend`)
- Frontend — `http://localhost:5173` (started by `apps/frontend`)

## Cloud parity

Local stack uses the same SDK code paths as production:

- **MinIO** is S3-compatible — `S3_ENDPOINT` is the only switch
- **Bedrock mock** returns deterministic 1024-dim Titan-V2-shaped vectors
- **Postgres** with `pgvector` matches RDS schema exactly
- **JWT** validation is identical (RS256, env-var keys)

Production swaps these for AWS RDS, S3, Bedrock — no code changes.

## Production deployment (AWS)

### Prerequisites

- AWS CLI configured (`aws sts get-caller-identity` must work)
- Terraform ≥ 1.9 on PATH
- Docker with buildx support
- `pnpm dev:up` run at least once (generates `.dev/keys/`)

### Deploy

```bash
export TF_VAR_db_password="choose-a-strong-password"
./infra/deploy.sh
```

The script does the following, in order:

1. Reads RS256 JWT keys from `.dev/keys/`
2. Creates ECR repositories (targeted Terraform apply)
3. Builds and pushes Docker images for `backend` and `mcp-server`
4. Provisions the full AWS stack (VPC, RDS PG16, S3, ALB, ECS Fargate services)
5. Builds and pushes the frontend image with `VITE_MCP_SERVER_URL` baked in (defaults to the public Cloudflare Worker proxy)
6. Re-applies Terraform so the frontend task definition uses the real image tag
7. Runs Prisma migrations via a one-off ECS task (including `pg_trgm` + `vector` extensions required for search)
8. Seeds default users
9. Forces rolling deployments for all three services

On completion the script prints the ALB URL, seed credentials, and the claude.ai / CoPilot / ChatGPT Enterprise MCP URL.

### Commands

| Command                             | When to use                                                                            |
| ----------------------------------- | -------------------------------------------------------------------------------------- |
| `./infra/deploy.sh`                 | Full stack deploy (first time, or any backend/MCP/schema change)                       |
| `./infra/deploy.sh --frontend-only` | Rebuild & redeploy frontend only (fast — rebakes `VITE_MCP_SERVER_URL`)                |
| `./infra/deploy.sh --migrate-only`  | Re-run Prisma migrations (e.g. after a new migration is merged, or search returns 500) |
| `./infra/deploy.sh --destroy`       | Tear down all infra                                                                    |

### MCP HTTPS proxy

claude.ai, CoPilot, and ChatGPT Enterprise all require **HTTPS** for MCP connectors. The ALB is HTTP-only in this stack (public HTTPS requires a custom domain + ACM cert), so a Cloudflare Worker fronts the ALB and reverse-proxies `/mcp*` traffic over HTTPS:

```
Claude → https://arthub-mcp.vladislav-fang.workers.dev/mcp  →  http://<ALB-DNS>/mcp
```

The Worker URL is stable across deploys and container restarts, so the deploy script bakes it into the frontend bundle once via `MCP_PUBLIC_URL` (defined at the top of `deploy.sh`). To point the frontend at a different proxy:

```bash
VITE_MCP_SERVER_URL=https://mcp.yourdomain.com ./infra/deploy.sh --frontend-only
```

### Troubleshooting

| Symptom                                                                        | Likely cause                                                                                                            | Fix                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Search returns HTTP 500                                                        | `pg_trgm` extension or `20260422_add_search_indexes` migration not applied                                              | `./infra/deploy.sh --migrate-only`                                                                                                                                                                    |
| API Keys page shows `http://ALB-DNS/mcp/…` instead of the Worker URL           | Frontend was built before `MCP_PUBLIC_URL` was set                                                                      | `./infra/deploy.sh --frontend-only`                                                                                                                                                                   |
| claude.ai connector test fails with "HTTPS required"                           | Same as above                                                                                                           | `./infra/deploy.sh --frontend-only`                                                                                                                                                                   |
| Worker URL returns 5xx but ALB `/health` is 200                                | Worker code redeployed without the proxy script — re-paste the proxy in the Cloudflare dashboard                        | —                                                                                                                                                                                                     |
| Seed task exits non-zero                                                       | Users already exist with a different password hash — the upsert preserves the row but returns success; check CloudWatch | Usually safe to ignore                                                                                                                                                                                |
| Terraform fails with "S3 bucket `ai-content-tfstate-<account>` does not exist" | State backend bucket hasn't been provisioned                                                                            | `aws s3api create-bucket --bucket ai-content-tfstate-<account> --region us-east-1 && aws s3api put-bucket-versioning --bucket ai-content-tfstate-<account> --versioning-configuration Status=Enabled` |

### Teardown

```bash
export TF_VAR_db_password="same-password"
./infra/deploy.sh --destroy
```

### Infrastructure layout

```text
infra/
  deploy.sh                   # One-command deploy / destroy
  terraform/
    main.tf                   # Provider, locals
    variables.tf
    vpc.tf                    # VPC, subnets, IGW, NAT
    security-groups.tf        # ALB, ECS, RDS security groups
    rds.tf                    # PostgreSQL 16 (db.t4g.micro, pgvector)
    s3.tf                     # Private S3 bucket + CORS
    ecr.tf                    # 3 ECR repos (backend, frontend, mcp-server)
    iam.tf                    # ECS exec role + task role (S3 + Secrets Manager)
    secrets.tf                # Secrets Manager for JWT keys
    alb.tf                    # ALB + path-based listener rules
    ecs.tf                    # Cluster + task definitions + Fargate services
    outputs.tf
    terraform.tfvars.example  # Variable reference (copy & fill before first run)
```

### ALB routing

| Path prefix                 | Target                   |
| --------------------------- | ------------------------ |
| `/api/*`, `/s/*`, `/auth/*` | Backend (port 3000)      |
| `/mcp`, `/mcp/*`            | MCP server (port 4000)   |
| `/*`                        | Frontend nginx (port 80) |

### MCP server config (claude.ai / CoPilot / ChatGPT Enterprise)

Use the HTTPS URL of the Cloudflare Worker proxy (shown in the deploy-complete banner and on the API Keys page):

```json
{
  "transport": "streamable-http",
  "url": "https://arthub-mcp.vladislav-fang.workers.dev/mcp/<your-api-key>"
}
```

The API key is embedded in the URL path — no `X-API-Key` header needed. Generate a key from the API Keys page in the UI.

### Production credentials (seeded on first deploy)

| Email                 | Password       | Role     |
| --------------------- | -------------- | -------- |
| `admin@local.test`    | `dev-admin`    | Admin    |
| `creator@local.test`  | `dev-creator`  | Creator  |
| `reviewer@local.test` | `dev-reviewer` | Reviewer |

---

## E2E for the AI test agent

```bash
pnpm test:e2e:ai
```

See [e2e/README.md](e2e/README.md) for the harness API. Each scenario gets its own
Postgres schema and MinIO bucket; concurrent runs are fully isolated.
