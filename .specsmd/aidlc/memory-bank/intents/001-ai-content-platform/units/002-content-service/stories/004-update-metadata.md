---
id: 004-update-metadata
unit: 002-content-service
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 002-content-service
implemented: true
---

# Story: 004-update-metadata

## User Story

**As a** Creator or Admin
**I want** to update content metadata (title, description, tags)
**So that** content remains accurate and discoverable

## Acceptance Criteria

- [ ] **Given** I am the creator of content, **When** I update title/description/tags, **Then** the changes are saved and reflected immediately
- [ ] **Given** I am an Admin, **When** I update any content's metadata, **Then** changes are saved
- [ ] **Given** I am a Reviewer, **When** I try to update metadata, **Then** 403 is returned
- [ ] **Given** metadata is updated, **When** saved, **Then** `embeddingPending: true` is set for re-embedding on next nightly run

## Technical Notes

- PATCH endpoint: only provided fields are updated (partial update)
- Validates title length (max 200 chars), tags (max 20 tags, 50 chars each)
- Sets `embeddingPending: true` on any metadata change

## Dependencies

### Requires
- 001-upload-content

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Empty title in patch | 400 validation error |
| No fields provided in patch | 400 "No fields to update" |

## Out of Scope

- Changing content type or file replacement (future bolt)
