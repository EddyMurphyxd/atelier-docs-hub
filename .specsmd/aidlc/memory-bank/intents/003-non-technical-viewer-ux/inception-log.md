---
intent: 003-non-technical-viewer-ux
created: 2026-04-24T12:00:00Z
completed: null
status: in-progress
---

# Inception Log: non-technical-viewer-ux

## Overview

**Intent**: Make the platform usable by non-technical viewers. Restructure content detail layout to promote feedback/discussion. Standardize centered layout across non-browse pages. Eliminate jargon. Human-readable author identity.
**Type**: brown-field (enhancement to existing UI)
**Created**: 2026-04-24

## Artifacts Created

| Artifact | Status | File |
|----------|--------|------|
| Requirements | ✅ | requirements.md |
| System Context | ✅ | system-context.md |
| Units | ✅ | units.md + units/*/unit-brief.md |
| Stories | ✅ | units/*/stories/*.md (14 stories) |
| Bolt Plan | ✅ | memory-bank/bolts/016,017,018/bolt.md |

## Summary

| Metric | Count |
|--------|-------|
| Functional Requirements | 14 |
| Non-Functional Requirements | 2 |
| Units | 2 |
| Stories | 14 (11 active Must, 3 deferred Should) |
| Bolts Planned | 3 (scoped to Must-only) |

## Decision Log

| Date | Decision | Rationale | Approved |
|------|----------|-----------|----------|
| 2026-04-24 | Rename "AI Brief Analysis" → "Summary" with disclaimer only | User: no need to emphasize AI; just add a disclaimer | Yes |
| 2026-04-24 | Comments move to full-width row below content | User: comments are core value; need space for long discussions | Yes |
| 2026-04-24 | Share affordance for all viewers (Copy link) | Non-owners cannot currently share at all | Yes |
| 2026-04-24 | Grant access by email only (remove user ID input) | User: non-tech users don't have user IDs | Yes |
| 2026-04-24 | Browse + Content Detail exempt from centered-container rule | These pages are intentionally full-width grid/split layouts | Yes |
| 2026-04-24 | FR-8 (team names) and FR-10 (revoke confirm) are Should priority | May need backend; lower risk if deferred | Yes |

## Scope Changes

| Date | Change | Reason | Impact |
|------|--------|--------|--------|

## Ready for Construction

**Checklist**:
- [x] Requirements documented
- [x] System context defined
- [x] Units decomposed
- [x] Stories created for all units
- [x] Bolts planned
- [ ] Human review complete (Checkpoint 3)

## Next Steps

1. Define system context
2. Decompose into units
3. Create stories per unit
4. Plan bolts → hand off to Construction Agent

## Dependencies

- FR-3 (email on comments) may depend on backend comment shape — check before building
- FR-8 (team names) may need `/me/teams` endpoint — verify or defer
