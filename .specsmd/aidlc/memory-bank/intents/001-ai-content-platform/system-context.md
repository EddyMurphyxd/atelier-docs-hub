---
intent: 001-ai-content-platform
phase: inception
status: context-defined
updated: 2026-04-20T00:00:00Z
---

# AI Content Platform — System Context

## System Overview

An internal platform for publishing, browsing, reviewing, and sharing AI-generated content (images, text, documents, code) among internal teams. Three runtime components: Vite+React SPA, Hono REST API, standalone MCP server — backed by RDS PostgreSQL t3.micro (metadata + pgvector) and S3 (files), deployed on AWS via Terraform.

## Context Diagram

```mermaid
C4Context
    title System Context — AI Content Platform

    Person(creator, "Creator", "Uploads and publishes AI-generated content, manages sharing access")
    Person(reviewer, "Reviewer", "Browses, views, reacts, and comments on content")
    Person(admin, "Admin", "Manages users, roles, and teams")
    Person(mcp_client, "MCP Client User", "Uses Claude Desktop / CoPilot / ChatGPT Enterprise")

    System_Boundary(platform, "AI Content Platform") {
        System(spa, "Frontend SPA", "Vite + React — browser UI for all user interactions")
        System(api, "Backend API", "Hono — REST API, business logic, access control")
        System(mcp, "MCP Server", "Standalone — exposes platform tools to AI clients")
    }

    System_Ext(apigw, "AWS API Gateway", "JWT validation, request routing")
    System_Ext(s3, "AWS S3", "BLOB storage for uploaded content files")
    System_Ext(rds, "AWS RDS PostgreSQL", "Metadata, users, permissions, comments, pgvector")
    System_Ext(sqs, "AWS SQS", "Async event queue for post-upload processing")
    System_Ext(bedrock, "AWS Bedrock", "Titan Embed V2 — nightly semantic embeddings")
    System_Ext(eventbridge, "AWS EventBridge", "Nightly scheduler for embedding jobs")
    System_Ext(mcp_host, "MCP Host", "Claude Desktop / CoPilot / ChatGPT Enterprise")

    Rel(creator, spa, "Uploads, publishes, manages sharing", "HTTPS")
    Rel(reviewer, spa, "Browses, views, reacts, comments", "HTTPS")
    Rel(admin, spa, "Manages users, roles, teams", "HTTPS")
    Rel(mcp_client, mcp_host, "Prompts AI assistant")
    Rel(mcp_host, mcp, "Calls MCP tools", "MCP / stdio or HTTP")

    Rel(spa, apigw, "API calls", "HTTPS/REST")
    Rel(mcp, apigw, "API calls", "HTTPS/REST")
    Rel(apigw, api, "Validated requests", "HTTP")
    Rel(api, rds, "Read/write metadata + vectors", "PostgreSQL")
    Rel(api, s3, "Upload/preview files via pre-signed URLs", "AWS SDK")
    Rel(api, sqs, "Publish post-upload events", "AWS SDK")
    Rel(eventbridge, bedrock, "Trigger nightly embedding job")
    Rel(bedrock, rds, "Store embedding vectors", "pgvector")
```

## Actors

| Actor | Type | Description |
|-------|------|-------------|
| Creator | Human | Uploads and publishes AI-generated content; grants/revokes team and user sharing access |
| Reviewer | Human | Browses, views, reacts (😍/👍/❓), and comments on content they have access to |
| Admin | Human | Manages all users, roles, and teams across the platform |
| MCP Client User | Human (indirect) | Interacts with platform via AI assistant (Claude Desktop, CoPilot, ChatGPT Enterprise) |
| MCP Host | System | Claude Desktop / CoPilot / ChatGPT Enterprise — calls MCP tools on behalf of user |
| AWS API Gateway | System | Validates JWT on all inbound requests; routes to Hono API |
| AWS S3 | System | Stores uploaded content files (private buckets, pre-signed URL access only) |
| AWS RDS PostgreSQL | System | Stores metadata, users, sessions, teams, permissions, comments, reactions, pgvector embeddings |
| AWS SQS | System | Async queue for post-upload processing events |
| AWS Bedrock (Titan Embed V2) | System | Generates semantic embeddings nightly; data stays in-VPC |
| AWS EventBridge | System | Schedules nightly embedding Lambda job |

## External Integrations

| System | Direction | Data Exchanged | Protocol | Notes |
|--------|-----------|----------------|----------|-------|
| AWS API Gateway | Inbound | All API requests + JWT validation | HTTPS | Auth boundary; routes to Hono API |
| AWS S3 | Read/Write | Binary content files | AWS SDK | Private buckets; pre-signed URLs for preview; no public access |
| AWS RDS PostgreSQL | Read/Write | All relational + vector data | PostgreSQL (Prisma) | In VPC private subnet |
| AWS SQS | Outbound | Post-upload event messages | AWS SDK | Async BLOB processing pipeline |
| AWS Bedrock Titan Embed V2 | Outbound | Content text for embedding | AWS SDK | Nightly batch; in-VPC, no external API |
| AWS EventBridge | Inbound (trigger) | Scheduled cron events | AWS SDK | Triggers nightly embedding Lambda |
| MCP Host | Inbound | MCP tool calls | MCP protocol (stdio/HTTP) | Standalone MCP server process |

## Data Flows

### Inbound
- User authentication (email + password → JWT issued)
- Content upload (binary file + metadata)
- MCP tool calls: `publish_content`, `search_content`, `get_content`, `list_content`, `get_comments`, `add_comment`, `update_metadata`
- User actions: browse, view, react, comment, manage teams/sharing

### Outbound
- Pre-signed S3 URLs for file previews (time-limited)
- SQS events on content upload (async processing)
- JWT tokens to authenticated clients
- RFC 7807 error responses
- Embedding vectors stored in pgvector (RDS)

## Local Development Stack

For local execution and AI-driven E2E testing, AWS dependencies are substituted with self-hosted equivalents:

| Cloud Service | Local Substitute | Notes |
|---------------|------------------|-------|
| AWS RDS PostgreSQL | Postgres 16 in Docker (with `pgvector` + `pg_trgm`) | Same SQL, same SDK, same migrations |
| AWS S3 | MinIO in Docker | S3-compatible API; same `@aws-sdk/client-s3` calls |
| AWS Bedrock Titan Embed V2 | In-process mock returning deterministic 1024-dim vectors | Same client interface (`createBedrockClient({ mock: true })`) |
| AWS API Gateway | Hono middleware (in-process JWT validation) | Same JWT format/keys |
| AWS EventBridge | Manual trigger (`pnpm jobs:embed`) or Vitest invocation | Cron logic still tested via unit tests |
| AWS SQS | In-memory queue stub | Async path exercised; no infra required |

Local stack and AI E2E harness are owned by unit `008-dev-environment`. See `pnpm dev:up` and `pnpm test:e2e:ai`.

## High-Level Constraints

- Must run on AWS (Terraform-provisioned infrastructure, fully IaC)
- MCP server: Lambda in dev, Fargate in prod; must support stdio transport for Claude Desktop
- S3 buckets private; content accessible only via pre-signed URLs
- RDS in private VPC subnet — no public DB exposure
- All embedding data stays within AWS VPC (Bedrock Titan Embed V2)
- No public/anonymous access — all endpoints require valid JWT
- SSO-ready: JWT issuer/JWKS configurable via environment variables
- Production budget ≤ $100/month (~$60–70 estimated)

## Key NFR Goals

- API p95 latency < 300ms (non-upload endpoints)
- Search p95 latency < 500ms for up to 100k content items
- Max upload file size: 500MB
- Availability: 99.5% (internal platform)
- Embedding incremental cost < $0.05/night at MVP scale
- Zero PII in logs without audit trail
