---
id: 005-upload-form-prefill
unit: 011-ai-document-intelligence
intent: 001-ai-content-platform
status: draft
priority: should
created: 2026-04-24T09:00:00Z
assigned_bolt: 011-ai-document-intelligence
implemented: false
---

# Story: 005-upload-form-prefill

## User Story

**As a** content creator editing an already-uploaded item
**I want** the edit form to pre-populate AI-suggested description and tags
**So that** I can accept or refine the suggestions instead of writing metadata from scratch

## Acceptance Criteria

- [ ] **Given** the creator opens the edit form for content where `analysisStatus = complete`, **When** the form loads, **Then** description and tags fields are pre-filled with `ai_description` and `ai_tags` respectively (only if the user-supplied fields are empty)
- [ ] **Given** the user has already supplied their own description/tags, **When** the edit form loads, **Then** AI suggestions are shown in a secondary row below the field as "AI suggestion: …" with an "Apply" button — they do not overwrite existing values
- [ ] **Given** the user clicks "Apply" on an AI suggestion, **When** it is applied, **Then** the form field is updated and the suggestion row disappears
- [ ] **Given** `analysisStatus = pending` or `failed`, **When** the edit form loads, **Then** no AI suggestions are shown and the form behaves as before

## Technical Notes

- Edit form already exists from bolt 007; this adds an AI suggestion layer on top
- Pre-fill only applies to `description` and `tags` fields — title pre-fill is out of scope (title is required; empty title is rare)
- `analysisStatus` and `ai_*` fields fetched alongside content detail — add to existing `GET /api/v1/content/:id` response or use the analysis endpoint

## Dependencies

### Requires
- 004-brief-analysis-ui (same data source, consistent display approach)

### Enables
- None (terminal story for this unit)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| AI description identical to user description | "Apply" button not shown |
| User clears their own description after seeing AI suggestion | AI suggestion becomes the pre-fill (treat empty field as candidate) |
| Analysis completes while edit form is open | Form does not auto-update; suggestions available only on next form load |

## Out of Scope

- Auto-saving AI suggestions without user confirmation
- AI suggestion for the `title` field (user is required to provide a title at upload time)
