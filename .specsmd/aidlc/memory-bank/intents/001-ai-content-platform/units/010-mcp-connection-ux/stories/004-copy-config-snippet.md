---
id: 004-copy-config-snippet
unit: 010-mcp-connection-ux
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-23T00:00:00Z
assigned_bolt: 010-mcp-connection-ux
implemented: false
---

# Story: 004-copy-config-snippet

## User Story

**As a** creator setting up Claude Desktop
**I want** to copy the `claude_desktop_config.json` snippet with a single click
**So that** I can paste it into my config file without manual editing

## Acceptance Criteria

- [ ] **Given** a config snippet is displayed, **When** I click the "Copy" button, **Then** the full JSON is copied to clipboard and the button label changes to "Copied ✓" for 2 seconds then resets
- [ ] **Given** the clipboard API is unavailable (non-HTTPS or blocked), **When** I click "Copy", **Then** the snippet is highlighted/selected so I can manually copy it
- [ ] **Given** I have selected an API key from the dropdown, **When** I copy, **Then** the copied JSON contains my actual key (not a placeholder)
- [ ] **Given** the JSON is multi-line and formatted, **When** pasted into a file, **Then** it is valid JSON with correct indentation

## Technical Notes

- Use `navigator.clipboard.writeText(text)` — wrap in try/catch; fallback to `document.execCommand('copy')` on failure
- `ConfigSnippet` component: syntax-highlighted code block (use `highlight.js` or simple `<pre>` with Tailwind) + Copy button
- Format JSON with `JSON.stringify(config, null, 2)` before display and copy
- Button state: `idle → copied → idle` (2s timeout via `useState` + `setTimeout`)

## Dependencies

### Requires
- 003-connect-page (snippet rendered on that page)

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Clipboard write fails silently | Fallback selection; user sees text highlighted |
| User copies twice quickly | Second copy resets the 2s timer |

## Out of Scope

- Download as file button (future enhancement)
- Auto-detecting Claude Desktop config file location (OS-specific, out of scope for v1)
