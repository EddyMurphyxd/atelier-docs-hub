# Data Stack

## Overview

RDS PostgreSQL t3.micro (single-AZ) for relational data (users, sessions, objects/metadata, comments, roles/access), accessed via Prisma ORM. S3 handles object file storage (defined in tech-stack).

## Database

RDS PostgreSQL t3.micro on AWS:
- Fully Terraform-managed, in VPC — no external SaaS dependency, maintains infra-as-code discipline
- Single-AZ for MVP (cost optimized); multi-AZ upgrade is a Terraform flag when needed
- PostgreSQL 16 — full access to extensions (pgcrypto, uuid-ossp, pg_trgm for search, etc.)
- Core entities: users, sessions, content objects + metadata, comments, ratings, roles/access rights, sharing grants
- ~$13–15/month (20GB gp2 storage)
- Upgrade path: Aurora Serverless v2 is a one-line Terraform change — zero Prisma/app code changes
- Content files are sensitive (internal documents) — DB stays in private VPC subnet, no public exposure

## ORM / Database Client

Prisma:
- Schema-first: `schema.prisma` is the single source of truth for data models, generates fully-typed TypeScript client
- Migrations tracked as SQL files in `prisma/migrations/` — reviewable in PRs, deterministic application
- Escape hatch: `prisma.$queryRaw` for high-throughput or complex queries needing raw SQL
- Tradeoff: query engine layer adds slight overhead; negligible for internal platform workloads

## Decision Relationships

- RDS PostgreSQL connects via standard connection string — Prisma works identically; switching to Aurora later requires only a Terraform change
- S3 (from tech-stack) stores content files; RDS stores metadata and all relational data — large binaries never touch the DB
- Prisma's generated types integrate cleanly with Hono's TypeScript-first request handlers
- RDS in private VPC subnet aligns with content sensitivity requirement (internal documents, no public DB exposure)
