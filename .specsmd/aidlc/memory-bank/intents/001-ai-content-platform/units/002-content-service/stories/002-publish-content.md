---
id: 002-publish-content
unit: 002-content-service
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 002-content-service
implemented: true
---

# Story: 002-publish-content

## User Story

**As a** Creator
**I want** to publish uploaded content
**So that** it becomes visible to my teams and any explicitly granted users

## Acceptance Criteria

- [ ] **Given** I have an uploaded content item, **When** I click Publish, **Then** content status changes to `published` and `publishedAt` is set
- [ ] **Given** content is published, **When** published, **Then** access-service is notified to apply default team visibility (creator's teams)
- [ ] **Given** content is already published, **When** I try to publish again, **Then** a 409 is returned
- [ ] **Given** I am not the creator of the content, **When** I try to publish it, **Then** 403 is returned

## Technical Notes

- Publish is a state transition: `unpublished` → `published`
- Calls access-service `applyDefaultVisibility(contentId, creatorId)` after status update
- Transactional: if access-service call fails, publish is rolled back

## Dependencies

### Requires
- 001-upload-content

### Enables
- 003-preview-content (content must be published to be previewed by others)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Creator has no teams | Content published but only visible to creator |
| access-service unavailable | Publish rolled back, 503 returned |

## Out of Scope

- Approval workflow (creator publishes directly for v1)
- Unpublish / archive (future bolt)
