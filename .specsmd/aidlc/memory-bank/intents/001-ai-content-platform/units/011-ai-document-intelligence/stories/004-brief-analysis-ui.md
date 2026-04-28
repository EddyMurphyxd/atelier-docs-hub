---
id: 004-brief-analysis-ui
unit: 011-ai-document-intelligence
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 011-ai-document-intelligence
implemented: false
---

# Story: 004-brief-analysis-ui

## User Story

**As a** content viewer
**I want** to see an AI-generated "Brief Analysis" section on the content detail page
**So that** I can quickly understand what the content is about without reading it fully

## Acceptance Criteria

- [ ] **Given** a content detail page loads and `analysisStatus = pending` or `processing`, **When** the section renders, **Then** it shows "AI analysis in progress…" with a spinner and polls every 3s
- [ ] **Given** `analysisStatus = complete`, **When** the section renders, **Then** it shows: AI description, AI tags (as chips), and AI suggested title (if different from the stored title)
- [ ] **Given** `analysisStatus = failed` or `unavailable`, **When** the section renders, **Then** it shows "Brief Analysis unavailable" with no error state that blocks the page
- [ ] **Given** the page is viewed by a user without content access, **Then** the section is not rendered (403 is caught at the page level before this section mounts)

## Technical Notes

- Component: `BriefAnalysisSection` placed below the file preview, above reactions/comments
- Uses TanStack Query `refetchInterval: 3000` while status is `pending`/`processing`; stops refetch on `complete`/`failed`
- Polling endpoint: `GET /api/v1/content/:id/analysis`
- AI tags rendered as readonly chip elements (same style as user-supplied tags)
- Suggested title only shown if it differs from `content.title`

## Dependencies

### Requires
- 003-analysis-status-api (backend endpoint)

### Enables
- 005-upload-form-prefill (same data surfaced in edit form)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Bedrock returns empty description | Show "No description generated" |
| AI tags array is empty | Tags chip row not rendered |
| User navigates away mid-poll | TanStack Query cleanup cancels refetch |

## Out of Scope

- Editing AI-generated fields directly from this section (read-only; edit is via upload form)
- Displaying raw Bedrock confidence scores
