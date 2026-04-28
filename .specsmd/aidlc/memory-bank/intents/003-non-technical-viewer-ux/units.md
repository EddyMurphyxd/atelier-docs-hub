---
intent: 003-non-technical-viewer-ux
phase: inception
status: draft
created: 2026-04-24T12:00:00Z
updated: 2026-04-24T12:00:00Z
---

# Units: 003-non-technical-viewer-ux

## Requirement-to-Unit Mapping

- **FR-1**: Layout reflow — content detail page → `002-viewer-ux-ui`
- **FR-2**: AI Brief Analysis → "Summary" + disclaimer → `002-viewer-ux-ui`
- **FR-3**: Comment author shows email → `001-comment-author-api` (backend) + `002-viewer-ux-ui` (display)
- **FR-4**: Remove markdown jargon from composer → `002-viewer-ux-ui`
- **FR-5**: Reactions — hide zero counts → `002-viewer-ux-ui`
- **FR-6**: Share button + Copy link for viewers → `002-viewer-ux-ui`
- **FR-7**: Grant access by email → `002-viewer-ux-ui` (email input already resolves via backend)
- **FR-8**: Show team names in access panel → `002-viewer-ux-ui`
- **FR-9**: Shareable link — explicit Copy + toast → `002-viewer-ux-ui`
- **FR-10**: Revoke access confirmation → `002-viewer-ux-ui`
- **FR-11**: Breadcrumb navigation → `002-viewer-ux-ui`
- **FR-12**: Replace kind glyphs with icons → `002-viewer-ux-ui`
- **FR-13**: Centered container on non-browse/detail pages → `002-viewer-ux-ui`
- **FR-14**: Browse empty state for non-creator viewers → `002-viewer-ux-ui`
- **FR-Browse**: Browse page UI redesign (card list with preview strip, list/grid toggle) → `002-viewer-ux-ui`

## Units

### Unit 001: comment-author-api
- **Purpose**: Extend the comment API response to include `authorEmail` alongside `authorId`
- **Responsibility**: Backend-only — join User email onto Comment in the list-comments query
- **Assigned Requirements**: FR-3 (backend half)
- **Unit Type**: backend
- **Default Bolt Type**: simple-construction-bolt (small surgical change, no new domain model)
- **Dependencies**: None
- **Interface**: `GET /content/:id/comments` returns `Comment & { authorEmail: string }` 

### Unit 002: viewer-ux-ui
- **Purpose**: All frontend UX improvements for content browsing, sharing, and feedback
- **Responsibility**: React components — layout, labeling, sharing panel, reactions, comments, browse page, toast, icons, centered layout
- **Assigned Requirements**: FR-1 through FR-14 + FR-Browse
- **Unit Type**: frontend
- **Default Bolt Type**: simple-construction-bolt
- **Dependencies**: `001-comment-author-api` (for author email display)
- **Interface**: Consumes existing backend APIs + updated comment endpoint

## Dependency Graph

    001-comment-author-api ──► 002-viewer-ux-ui
