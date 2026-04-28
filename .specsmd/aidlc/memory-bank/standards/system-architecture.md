# System Architecture

## Overview

Hybrid architecture: layered domain-driven services internally, async events only for heavy BLOB operations. REST API surface, JWT auth enforced at AWS API Gateway boundary.

## Architecture Style

Hybrid:
- Each service (backend API, MCP server) uses domain-driven layering internally (`domain/`, `application/`, `infrastructure/`)
- Synchronous REST for standard operations (CRUD, metadata, access control)
- Async events via SQS/EventBridge for heavy BLOB operations only (e.g., post-upload processing, virus scanning, thumbnail generation)
- Rationale: event-driven for everything is overkill at this stage; BLOB operations are the primary async use case

## API Design

REST:
- Hono backend exposes REST API consumed by the Vite+React SPA and the standalone MCP server
- Stable, well-understood contract — important given MCP server is an independent consumer
- No GraphQL or tRPC; REST keeps the MCP server integration simple and language-agnostic

## Security Patterns

AWS API Gateway as auth boundary:
- API Gateway validates JWT on all inbound requests (signature, expiry, claims)
- Internal traffic (API Gateway → ECS services) is trusted — no redundant token validation per service
- Future SSO (OIDC/SAML) swap is isolated to API Gateway configuration
- Rationale: single enforcement point reduces attack surface and simplifies service code

## Caching Strategy

None at initial release:
- Aurora Serverless v2 handles query load for the internal platform scale
- Deferred to optimization phase when there is measured evidence of bottlenecks
- Redis (ElastiCache) is the natural next step for session cache and hot-path metadata queries when needed

## Decision Relationships

- API Gateway auth boundary aligns with Custom JWT → SSO migration path from tech-stack
- Async BLOB events (SQS) complement S3 object storage from tech-stack
- Domain-driven layering per service aligns with file organization in coding-standards
