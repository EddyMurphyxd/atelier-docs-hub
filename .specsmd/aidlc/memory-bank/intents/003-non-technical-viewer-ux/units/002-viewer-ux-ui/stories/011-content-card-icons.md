---
id: 011-content-card-icons
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: draft
priority: should
created: 2026-04-24T12:00:00Z
assigned_bolt: 018-viewer-ux-ui-sharing
implemented: false
---

# Story: 011-content-card-icons

## User Story

**As a** user browsing the content library
**I want** content type icons I recognize at a glance
**So that** I instantly know if something is a document, image, or code file without reading the label

## Acceptance Criteria

- [ ] **Given** Lucide React is installed (`lucide-react` in `apps/frontend/package.json`), **When** the app builds, **Then** no build errors
- [ ] **Given** each content kind (IMAGE, DOCUMENT, CODE, TEXT, MARKDOWN), **When** rendered in `ContentCard`, **Then** a distinct Lucide icon is shown instead of the Unicode glyph
- [ ] **Given** the card thumbnail area, **When** rendered, **Then** icon is centered in the colored `aspect-video` block, sized at ~40px
- [ ] **Given** a content card, **When** rendered, **Then** a 1-line description excerpt is shown below the title (if `content.description` is present), truncated to 1 line

## Technical Notes

- `pnpm add lucide-react --filter @ai-content/frontend`
- Icon mapping: `IMAGE → <ImageIcon>`, `DOCUMENT → <FileText>`, `CODE → <Code2>`, `TEXT → <AlignLeft>`, `MARKDOWN → <FileCode>`
- Render `<Icon className="w-10 h-10" />` inside the existing `KIND_BG` colored block
- Description excerpt: `<p className="text-xs text-ink-muted line-clamp-1 mt-1">{content.description}</p>` — only if `content.description`

## Dependencies

### Requires
- None (independent visual change)

### Enables
- 012-browse-page-redesign (uses same icon components)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Unknown kind value | Falls back to generic `<File>` icon |
| No description on content | Description line not rendered |

## Out of Scope

- Custom SVG icons
- Kind-specific card colors change
