---
id: 002-upload-content-tool
unit: 012-mcp-tools-v2
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 012-mcp-tools-v2
implemented: false
---

# Story: 002-upload-content-tool

## User Story

**As an** MCP client user
**I want** to call `upload_content` with a base64-encoded file
**So that** I can publish AI-generated artifacts to the platform directly from my LLM conversation

## Acceptance Criteria

- [ ] **Given** the MCP server is running, **When** `upload_content` is listed, **Then** its JSON Schema includes `filename` (required), `content` (required, base64 string), `mimeType` (required), and optional `title`, `description`, `tags`
- [ ] **Given** valid inputs, **When** `upload_content` is called, **Then** it decodes base64, posts multipart to `POST /api/v1/content`, and returns a success message with the new `contentId`
- [ ] **Given** the upload succeeds, **When** the tool responds, **Then** the message states "Content uploaded successfully. AI analysis is in progress. Content ID: {id}"
- [ ] **Given** `content` payload exceeds ~1MB (base64), **When** the tool is called, **Then** it returns a clear message: "File is too large to upload via MCP. Use the web UI for files over 1 MB."
- [ ] **Given** an invalid mimeType or malformed base64, **When** the tool is called, **Then** it returns a descriptive validation error

## Technical Notes

- Tool name: `upload_content`
- Input schema:
  ```json
  {
    "filename": { "type": "string" },
    "content": { "type": "string", "description": "Base64-encoded file content" },
    "mimeType": { "type": "string" },
    "title": { "type": "string" },
    "description": { "type": "string" },
    "tags": { "type": "array", "items": { "type": "string" } }
  }
  ```
- Decode base64 in tool handler → `Buffer.from(content, 'base64')` → `Blob`
- Build `FormData` with file blob + metadata fields
- POST to `POST /api/v1/content` (same endpoint as UI; backend handles S3 put + DB insert + enqueue)
- Size check: if `content.length > 1_400_000` (base64 ~ 1MB binary), reject before decoding

## Dependencies

### Requires
- 006-mcp-server (tool registration + HTTP client setup)
- 002-content-service (upload endpoint must exist)

### Enables
- 003-upload-triggers-analysis (analysis is triggered by the same upload endpoint)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| User omits `title` | Backend uses `filename` as fallback title (or AI suggested title post-scan) |
| mimeType not in allowed list | Return descriptive error with allowed types |
| Backend returns 413 (too large) | Propagate as user-friendly message |

## Out of Scope

- Pre-signed URL upload path (future bolt for files > 1MB)
- Uploading multiple files in one call
