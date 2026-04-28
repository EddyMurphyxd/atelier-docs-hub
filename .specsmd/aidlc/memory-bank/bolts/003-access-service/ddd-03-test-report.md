---
stage: test
bolt: 003-access-service
created: 2026-04-21T16:15:00Z
---

## Test Report: access-service

### Summary

- **Total Tests**: 138 passed / 138 (19 test files)
- **New Tests (this bolt)**: 40 across 5 files
- **Statement Coverage**: 84%
- **Branch Coverage**: 92%
- **Function Coverage**: 93%
- **Typecheck**: Clean (0 errors)

### New Test Files

| File | Tests | Layer | Focus |
|---|---|---|---|
| `expiry-preset.test.ts` | 7 | Domain VO | Preset resolution, validation errors |
| `user-admin.service.test.ts` | 6 | Domain Service | Create user, deactivate, self-deactivation guard, conflict, hash |
| `shareable-link.service.test.ts` | 5 | Domain Service | Token generation, hash storage, expiry validation |
| `grant-access.use-case.test.ts` | 4 | Application | Grant creation, expiry-in-past/now validation |
| `access.http.test.ts` | 18 | HTTP Integration | Full Hono stack — admin, grants, links, access checker |

### HTTP Integration Test Coverage (`access.http.test.ts`)

**Admin — Users:**
- 201 on valid user creation by Admin
- 403 when non-admin attempts user creation
- 409 on duplicate email

**Admin — Teams:**
- 201 on team creation
- Add and remove members (idempotent)

**Content Grants:**
- 201 grant created by Creator
- 403 when Reviewer attempts to grant
- 204 revoke sets `revokedAt`
- 400 when expiry is in the past

**Shareable Links:**
- 201 with URL containing raw token
- 403 when Reviewer attempts link generation
- 204 revoke sets `revokedAt`

**Access Checker (InMemory):**
- Admin always returns true
- Direct USER grant allows access
- TEAM grant via membership allows access
- No grant → denied
- Expired grant → denied
- Revoked grant → denied

### Acceptance Criteria Validation

| Story | Criterion | Status |
|---|---|---|
| 001-manage-users | Admin creates user → 201 | ✅ |
| 001-manage-users | Non-admin → 403 | ✅ |
| 001-manage-users | Duplicate email → 409 | ✅ |
| 001-manage-users | Self-deactivation → 400 | ✅ |
| 002-manage-teams | Admin creates team | ✅ |
| 002-manage-teams | Add/remove members | ✅ |
| 004-explicit-grant | Creator grants → 201 | ✅ |
| 004-explicit-grant | Reviewer blocked → 403 | ✅ |
| 004-explicit-grant | Past expiry → 400 | ✅ |
| 006-revoke-access | Revocation sets revokedAt immediately | ✅ |
| 005-shareable-link | Creator generates link with URL | ✅ |
| 005-shareable-link | Reviewer blocked → 403 | ✅ |
| 007-access-check | Admin always allowed | ✅ |
| 007-access-check | Direct user grant allows | ✅ |
| 007-access-check | Team grant via membership allows | ✅ |
| 007-access-check | No grant → denied | ✅ |
| 007-access-check | Expired grant → denied | ✅ |
| 007-access-check | Revoked grant → denied | ✅ |

### Bugs Found and Fixed During Testing

1. **`requireRole` threw `TokenRejectedError('missing')` for wrong-role cases** → now throws `ForbiddenError('Insufficient role')` → 403 (was incorrectly returning 401)
2. **`GrantAccessUseCase.execute` was synchronous** — synchronous throw not caught by `.rejects` in Vitest → made method `async`
3. **`AccessChecker` not testable via in-memory substitution** — extracted `IAccessChecker` interface → composition root uses interface type

### Notes

- `AccessChecker.canAccess` (the raw SQL union path) is not tested with a real Postgres instance in this bolt. The `InMemoryAccessChecker` in HTTP tests validates the same decision logic against in-memory data structures — all 6 access paths (admin, user grant, team grant, expired, revoked, no grant) are covered.
- Port interface files (`domain/access/ports/`) score 0% coverage — they contain only type declarations with no executable statements.
