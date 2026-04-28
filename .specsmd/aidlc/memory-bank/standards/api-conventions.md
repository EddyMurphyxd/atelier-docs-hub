# API Conventions

## Overview

REST API with URL versioning, envelope response format, RFC 7807 error responses, and per-endpoint pagination strategy.

## API Style

REST via Hono backend, versioned via URL prefix.

## Versioning

URL prefix: `/api/v1/...`
- Explicit, easy to route at API Gateway level
- Breaking changes increment the version prefix

## Response Format

Envelope pattern:

**Single resource**:
```json
{
  "data": { ...resource }
}
```

**Collection**:
```json
{
  "data": [ ...resources ],
  "meta": {
    "total": 42,
    "nextCursor": "opaque-cursor-string"
  }
}
```

## Error Format

RFC 7807 Problem Details:
```json
{
  "type": "https://example.com/errors/not-found",
  "title": "Resource Not Found",
  "status": 404,
  "detail": "Object with id '123' does not exist.",
  "instance": "/api/v1/objects/123"
}
```
- Machine-readable `type` URI identifies the error class
- `detail` is human-readable, safe to surface to clients
- Stack traces never included in responses (development logging only)

## Pagination

TBD per endpoint:
- **Cursor-based** (`nextCursor` in meta) — preferred for BLOB/object lists where datasets are large and order is stable
- **Offset-based** (`page`, `pageSize`, `total` in meta) — acceptable for small, bounded datasets
- Decision made at story level during Inception

## Decision Relationships

- Error format aligns with custom domain error classes from coding-standards — domain errors map to RFC 7807 `type` URIs
- Envelope `meta.nextCursor` anticipates cursor pagination for S3-backed object lists
- URL versioning (`/api/v1`) is enforced at AWS API Gateway routing level
