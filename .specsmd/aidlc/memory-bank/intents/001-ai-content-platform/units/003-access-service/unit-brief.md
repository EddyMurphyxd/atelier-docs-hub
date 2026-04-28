---
unit: 003-access-service
intent: 001-ai-content-platform
phase: inception
status: complete
created: 2026-04-20T00:00:00Z
updated: 2026-04-20T00:00:00Z
---

# Unit Brief: Access Service

## Purpose

Enforces RBAC and content visibility rules. Manages teams, per-user grants, time-limited shareable links, and default team visibility on publish.

## Scope

### In Scope
- Role management (Admin, Creator, Reviewer)
- Team CRUD (Admin only)
- User-to-team assignments
- Default team visibility on publish (content auto-shared with creator's teams)
- Per-user and per-team explicit grants
- Time-limited shareable link generation and validation (1h / 24h / 7d / custom)
- Access revocation (immediate effect)
- User management (Admin creates/deactivates users)

### Out of Scope
- JWT issuance → 001-auth-service
- Content storage → 002-content-service
- Search visibility filtering (consumes access-service API) → 005-search-service

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-5 | RBAC: Admin, Creator, Reviewer roles enforced on all endpoints | Must |
| FR-6 | Teams + permission-based sharing + time-limited shareable links | Must |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| User | Platform user with role | id, email, role, teamIds, isActive |
| Team | Group of users | id, name, memberIds, createdBy |
| ContentGrant | Access grant (user or team) | id, contentId, granteeId, granteeType, expiresAt, createdBy |
| ShareableLink | Time-limited access link | id, contentId, token, expiresAt, createdBy |

### Key Operations
| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| createTeam | Admin creates a team | name, memberIds | Team |
| assignUserToTeam | Admin adds user to team | userId, teamId | updated Team |
| grantAccess | Share content with user/team | contentId, granteeId, expiresAt | ContentGrant |
| generateShareableLink | Create time-limited link | contentId, expiresAt | ShareableLink token |
| checkAccess | Verify user can access content | userId, contentId | boolean |
| revokeAccess | Remove grant immediately | grantId | void |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 7 |
| Must Have | 7 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-manage-users | Admin creates and deactivates users | Must | Planned |
| 002-manage-teams | Admin creates teams and assigns members | Must | Planned |
| 003-default-team-visibility | Content auto-shared with creator's teams on publish | Must | Planned |
| 004-explicit-grant | Creator grants access to specific user or team | Must | Planned |
| 005-shareable-link | Creator generates time-limited shareable link | Must | Planned |
| 006-revoke-access | Creator or Admin revokes access immediately | Must | Planned |
| 007-access-check | System enforces access on every content request | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 001-auth-service | JWT validation, userId/role from token |
| 002-content-service | contentId existence validation on grant |

### Depended By
| Unit | Reason |
|------|--------|
| 005-search-service | Filters browsable content by user's access |
| 006-mcp-server | Access check for all MCP tool calls |
| 007-ai-content-platform-ui | Team management, sharing UI |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| AWS RDS | Teams, grants, shareable links storage | Low |

---

## Technical Context

### Suggested Technology
- Hono middleware: `checkAccess(contentId)` — reusable across all content endpoints
- Prisma for teams, grants, links
- Crypto random token for shareable links (not guessable)
- Expiry enforced at query time (no background job needed — check `expiresAt < NOW()`)

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| 001-auth-service | JWT middleware | Shared Hono middleware |
| 002-content-service | contentId validation | Internal function |
| 005-search-service | Access-filtered content list | Internal function |

### Data Storage
| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| Teams | PostgreSQL | ~50 teams | Permanent |
| ContentGrants | PostgreSQL | ~10k rows | Permanent (soft delete on revoke) |
| ShareableLinks | PostgreSQL | ~1k rows | TTL = expiresAt |

---

## Constraints

- Revocation must take effect immediately (no caching of grants)
- Shareable link tokens must be cryptographically random (min 32 bytes)
- Only authenticated users can use shareable links (no anonymous access)
- Admin role required for user and team management

---

## Success Criteria

### Functional
- [ ] Unauthorized content request returns 403
- [ ] Expired shareable link returns 403
- [ ] Revoked access takes effect on next request
- [ ] Default team visibility applied on publish

### Non-Functional
- [ ] Access check adds < 10ms to request latency

### Quality
- [ ] Code coverage > 50%

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 003-access-service | ddd-construction-bolt | 001, 002, 003, 004, 005, 006, 007 | Full RBAC + sharing domain |
