---
unit: 001-auth-service
intent: 001-ai-content-platform
phase: inception
status: complete
created: 2026-04-20T00:00:00Z
updated: 2026-04-20T00:00:00Z
---

# Unit Brief: Auth Service

## Purpose

Handles user authentication — login, JWT issuance, token validation, and the shareable link redirect flow. SSO-ready by design.

## Scope

### In Scope
- Email + password login
- JWT (RS256) issuance and refresh
- JWT validation middleware (consumed by all other backend units)
- Shareable link flow: unauthenticated → login → redirect back to original URL
- SSO-ready config: issuer/JWKS via environment variables

### Out of Scope
- User management (Admin CRUD on users) → 003-access-service
- Team management → 003-access-service
- Registration self-service (users created by Admin for internal platform)

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-7 | Email + password login; JWT (RS256); SSO-ready; shareable link redirect flow | Must |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| User | Authenticated platform user | id, email, passwordHash, role, createdAt |
| Session | Active JWT session tracker | id, userId, jwtJti, issuedAt, expiresAt |

### Key Operations
| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| login | Validate credentials, issue JWT | email, password | JWT token |
| validateToken | Verify JWT signature + expiry | JWT | userId, role |
| redirectAfterLogin | Post-login redirect to original URL | redirectUrl | HTTP redirect |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 4 |
| Must Have | 4 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-user-login | User logs in with email and password | Must | Planned |
| 002-jwt-validation | JWT validated on every protected request | Must | Planned |
| 003-shareable-link-redirect | Unauthenticated user redirected to login then back | Must | Planned |
| 004-sso-ready-config | Auth config via environment variables | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| None | Foundational unit |

### Depended By
| Unit | Reason |
|------|--------|
| 002-content-service | Needs JWT validation middleware |
| 003-access-service | Needs userId from validated token |
| 004-interaction-service | Needs userId from validated token |
| 005-search-service | Needs userId for access-filtered results |
| 006-mcp-server | Needs API key → user identity resolution |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| AWS API Gateway | JWT validation at boundary | Low — standard JWT authorizer |
| AWS RDS | Store user credentials + sessions | Low |

---

## Technical Context

### Suggested Technology
- Hono middleware for JWT validation (shared across all routes)
- `jose` library for RS256 JWT signing/verification
- bcrypt for password hashing (cost factor 12)
- RS256 private key in AWS Secrets Manager

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| AWS API Gateway | JWT authorizer | HTTPS |
| RDS PostgreSQL | User + session storage | Prisma |

### Data Storage
| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| Users | PostgreSQL | ~500 rows (internal) | Permanent |
| Sessions | PostgreSQL | ~500 active | TTL = JWT expiry |

---

## Constraints

- Internal platform: no self-registration, users created by Admin
- JWT RS256 — private key in AWS Secrets Manager, not env vars
- SSO swap must require zero code changes (env-var-only config)

---

## Success Criteria

### Functional
- [ ] Login returns valid JWT on correct credentials
- [ ] Invalid credentials return 401
- [ ] Expired JWT returns 401 on protected routes
- [ ] Shareable link flow redirects correctly post-login

### Non-Functional
- [ ] Login p95 < 300ms
- [ ] Zero plaintext passwords in logs or DB

### Quality
- [ ] Code coverage > 50%
- [ ] All acceptance criteria met

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 001-auth-service | ddd-construction-bolt | 001, 002, 003, 004 | Core auth domain + JWT middleware |
