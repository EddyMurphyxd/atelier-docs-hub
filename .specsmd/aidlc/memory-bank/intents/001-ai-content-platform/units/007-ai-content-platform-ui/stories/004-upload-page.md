---
id: 004-upload-page
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 007-ai-content-platform-ui
implemented: true
---

# Story: 004-upload-page

## User Story

**As a** Creator
**I want** to upload a file and publish it with metadata
**So that** my team can discover and review my AI-generated content

## Acceptance Criteria

- [ ] **Given** I am a Creator, **When** I navigate to upload, **Then** I see a file drop zone and metadata form
- [ ] **Given** I select a file, **When** the upload starts, **Then** I see a progress bar with percentage
- [ ] **Given** the file uploads successfully, **When** I fill metadata and click Publish, **Then** content is published and I am redirected to its detail page
- [ ] **Given** I select an unsupported file type, **When** validated, **Then** I see an error before any upload starts
- [ ] **Given** I am a Reviewer, **When** I try to access the upload page, **Then** I am redirected away (role-based routing)

## Technical Notes

- Drag-and-drop + click-to-select file input
- Metadata fields: title (required), description, tags (multi-select/input), content type (auto-detected from MIME, overridable)
- React Hook Form + Zod validation
- Multipart upload progress via XHR `onprogress` or fetch streams

## Dependencies

### Requires
- 001-login-page
- 002-content-service: 001-upload-content
- 002-content-service: 002-publish-content

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Network failure mid-upload | Show error, allow retry |
| File > 500MB | Client-side validation before upload starts |
| User navigates away mid-upload | Warning dialog "Upload in progress" |

## Out of Scope

- Bulk upload (multiple files at once) — future bolt
- Draft saving before publish — open question
