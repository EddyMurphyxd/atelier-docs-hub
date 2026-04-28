# Tech Stack

## Overview

TypeScript monorepo (pnpm workspaces) with three runtime packages: a Vite + React SPA, a Hono backend API, and a standalone MCP server. Deployed on AWS via Terraform with S3 for object storage.

## Languages

TypeScript — used across all packages (frontend, backend, MCP server) for type safety and a unified developer experience.

## Framework

- **Frontend**: Vite + React (SPA)
- **Backend API**: Hono — lightweight, fast, edge-compatible
- **MCP Server**: Standalone process using `@modelcontextprotocol/sdk` (TypeScript) — separated so it can be consumed independently by Claude Desktop, CoPilot, ChatGPT Enterprise, and other MCP clients

## Authentication

Custom JWT for the first release — cost-free, no vendor lock-in. Architecture is SSO-ready: auth config (issuer, JWKS endpoint) stored as environment variables so future OIDC/SAML integration (e.g., Entra ID, Okta) is a config change, not a code change.

## Infrastructure & Deployment

Terraform + AWS — fully infrastructure-as-code, cloud-agnostic discipline:

| Component | Local | Dev | Prod |
|-----------|-------|-----|------|
| Frontend | Vite dev server | S3 + CloudFront | S3 + CloudFront |
| Backend API | `pnpm dev` (Hono) | ECS Fargate | ECS Fargate |
| MCP Server | stdio subprocess | Lambda | ECS Fargate |
| Database | Postgres 16 (Docker, pgvector + pg_trgm) | RDS PostgreSQL t3.micro | RDS PostgreSQL t3.micro |
| Object Storage | MinIO (Docker, S3-compatible) | S3 | S3 |
| Embeddings | Bedrock mock (deterministic 1024-dim) | Bedrock Titan Embed V2 | Bedrock Titan Embed V2 |
| Auth boundary | Hono middleware | AWS API Gateway | AWS API Gateway |

- **MCP Server split**: Lambda in dev (zero idle cost, fast iteration); Fargate in prod (predictable latency for AI assistant workflows — eliminates cold start degradation)
- **RDS t3.micro**: single-AZ, 20GB gp2, fully Terraform-managed and in VPC. Upgrade path to Aurora is a one-line Terraform change with zero app code changes
- **Estimated prod cost**: ~$60–70/month (within $100 budget)
- All infrastructure managed via Terraform workspaces (dev/prod environments)

## Package Manager

pnpm with workspaces — monorepo structure for the three packages (frontend, backend, MCP server).

## Local Development

Docker Compose brings up Postgres 16 (with `pgvector` + `pg_trgm`) and MinIO (S3-compatible) via `pnpm dev:up`. Bedrock is mocked locally (`BEDROCK_MOCK=true`) with deterministic hash-derived 1024-dim vectors matching Titan V2 schema. An AI E2E harness (`pnpm test:e2e:ai`) provides per-scenario isolation (scoped Postgres schemas + MinIO buckets) so an AI test agent can drive the stack autonomously. See unit `008-dev-environment`.

## Decision Relationships

- Hono and the MCP server both run in Node.js (TypeScript), simplifying shared utility packages within the monorepo
- Custom JWT auth is designed to be replaced by OIDC without structural changes — keep issuer/JWKS as env vars from day one
- S3 object storage is native to the AWS deployment target
