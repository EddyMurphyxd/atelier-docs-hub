---
id: 003-content-detail-page
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 007-ai-content-platform-ui
implemented: true
---

# Story: 003-content-detail-page

## User Story

**As a** user with access to content
**I want** to view a content detail page with preview, reactions, comments, and related content
**So that** I can engage with the artifact fully

## Acceptance Criteria

- [ ] **Given** I click a content card, **When** the detail page loads, **Then** I see: inline preview, title/metadata, reaction bar, comments thread, related content panel
- [ ] **Given** I react to content, **When** I click an emoji, **Then** my reaction is saved and counts update immediately (optimistic UI)
- [ ] **Given** I add a comment, **When** submitted, **Then** it appears in the thread without page reload
- [ ] **Given** related content exists, **When** displayed, **Then** I see 3–5 related items as clickable cards
- [ ] **Given** I do not have access, **When** I navigate to the URL directly, **Then** I see a 403 / "Access denied" page

## Technical Notes

- Preview rendered based on contentType: image (img tag), PDF (iframe/embed), code (syntax highlight), markdown (rendered HTML)
- Reaction bar: three emoji buttons with counts; active reaction highlighted
- Comments: threaded, markdown rendered, paginated (load more)
- Related content panel: horizontal scroll of 3–5 cards

## Dependencies

### Requires
- 002-browse-page
- 002-content-service: 003-preview-content
- 004-interaction-service: all stories
- 005-search-service: 005-related-content

### Enables
- 005-sharing-management (share button on detail page)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| No related content yet | Panel hidden or shows "Semantic analysis pending" |
| PDF preview fails to load | Show "Preview unavailable" message |

## Out of Scope

- Download button (future bolt)
- Video/audio player (future bolt)
