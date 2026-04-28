---
id: 003-access-filtered-results
unit: 005-search-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 005-search-service
implemented: false
---

# Story: 003-access-filtered-results

## User Story

**As a** platform system
**I want** all browse and search results to be filtered by user access
**So that** users never see content they are not permitted to view

## Acceptance Criteria

- [ ] **Given** content exists but user has no access, **When** user browses or searches, **Then** that content never appears in results
- [ ] **Given** a user's team grant expires, **When** they next search, **Then** expired content no longer appears
- [ ] **Given** an Admin user searches, **When** results returned, **Then** all published content is visible regardless of grants
- [ ] **Given** access filter is applied, **When** measured, **Then** it adds < 20ms to query time on 100k items

## Technical Notes

- Access filter implemented as a SQL subquery / CTE joining `content_grants`, `team_memberships`
- Single query: content + access check (no separate round-trip to access-service)
- Admin bypass: skip access filter if `role = 'ADMIN'`
- Indexed: `content_grants(userId, contentId, expiresAt)` and `team_memberships(userId, teamId)`

## Dependencies

### Requires
- 003-access-service: 007-access-check (logic reused, not called separately)

### Enables
- 001-browse-content
- 002-search-content

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| User belongs to 50 teams | Query handles via IN clause or JOIN, no N+1 |
| Content with both team and direct grant to same user | Deduped in results |

## Out of Scope

- Caching access results (deferred optimization)
