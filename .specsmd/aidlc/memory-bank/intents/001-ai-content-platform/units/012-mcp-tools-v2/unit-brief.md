---
unit: 012-mcp-tools-v2
intent: 001-ai-content-platform
phase: inception
status: planned
unit_type: backend
default_bolt_type: simple-construction-bolt
created: 2026-04-24T09:00:00Z
updated: 2026-04-24T09:00:00Z
---

# Unit Brief: MCP Tools v2

## Purpose

Extends the MCP server with two new tools that close the gap between what MCP clients can do vs. what UI users can do: `describe_content` returns the AI-generated brief analysis for any content item; `upload_content` allows an MCP client (Claude Desktop, CoPilot, etc.) to upload a file — including triggering the same async AI analysis pipeline used by the UI.

## Scope

### In Scope
- `describe_content(id)` — retrieves AI analysis status + result for a content item
- `upload_content(filename, content: base64, mimeType, metadata?)` — uploads a file and metadata, triggers AI analysis via pg-boss, returns new contentId
- Both tools authenticated via existing API key mechanism
- `upload_content` delegates to `POST /api/v1/content` (same backend endpoint as UI upload)
- `upload_content` file size guidance: practical limit ~1MB due to MCP base64 context window constraints; larger files should use pre-signed URL flow (future bolt)
- Error messages are human-readable (MCP responses are read by LLMs)

### Out of Scope
- Pre-signed URL upload flow for large files (> 1MB) — future bolt
- Modifying or deleting content via MCP — not in scope for this bolt
- Streaming file uploads via MCP (protocol does not support it)

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-NEW-5 | MCP tool `describe_content(id)` returns AI analysis result | Must |
| FR-NEW-6 | MCP tool `upload_content(filename, content, mimeType, metadata?)` uploads file + triggers AI scan | Must |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| DescribeContentInput | Input schema for describe_content | id: string |
| DescribeContentResult | Output | status, description, tags, suggestedTitle |
| UploadContentInput | Input schema for upload_content | filename, content (base64), mimeType, title?, description?, tags? |
| UploadContentResult | Output | contentId, analysisStatus, message |

### Key Operations
| Operation | MCP Tool | Delegates To |
|-----------|----------|-------------|
| Get AI analysis | `describe_content` | `GET /api/v1/content/:id/analysis` |
| Upload file + trigger scan | `upload_content` | `POST /api/v1/content` (multipart) |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 4 |
| Must Have | 4 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-describe-content-tool | MCP tool `describe_content` registered and callable | Must | Planned |
| 002-upload-content-tool | MCP tool `upload_content` registered and callable | Must | Planned |
| 003-upload-triggers-analysis | upload_content triggers AI analysis via pg-boss | Must | Planned |
| 004-mcp-tools-v2-error-messages | Human-readable error messages for both tools | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 006-mcp-server | Base MCP server scaffold, API key auth, HTTP+stdio transports |
| 011-ai-document-intelligence | `describe_content` reads from analysis endpoint; `upload_content` triggers same queue |
| 002-content-service | `upload_content` delegates upload to content service API |

### Depended By
| Unit | Reason |
|------|--------|
| None | Terminal unit (consumed by external MCP clients) |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| @modelcontextprotocol/sdk | Tool registration | Low |
| Backend API (Hono) | All delegation | Low |

---

## Technical Context

### Suggested Technology
- Extend existing MCP server (`apps/mcp-server/`) — add two tool handlers
- `describe_content`: thin wrapper around `GET /api/v1/content/:id/analysis`
- `upload_content`: decode base64 → create `FormData` → `POST /api/v1/content` with multipart body
- Return LLM-friendly text responses (not raw JSON) — e.g. "Content uploaded successfully. AI analysis is in progress (ID: abc-123)."

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| Backend API analysis endpoint | HTTP client | REST/JSON |
| Backend API content upload | HTTP client | REST multipart/form-data |

### Data Storage
- No new storage — delegates entirely to backend API

---

## Constraints

- base64 file payload: ~1MB practical limit imposed by MCP/LLM context window
- Tool responses must be LLM-readable text, not raw error objects
- No direct DB access — all via backend API HTTP calls
- Must work over both HTTP (prod) and stdio (Claude Desktop) transports

---

## Success Criteria

### Functional
- [ ] `describe_content` callable from Claude Desktop, returns structured analysis
- [ ] `upload_content` callable from Claude Desktop, creates content and enqueues scan
- [ ] Unauthorized API key returns clear error message
- [ ] File > 1MB returns informative message, not a crash

### Quality
- [ ] Both tools have unit tests with mocked HTTP calls
- [ ] Code coverage > 50%

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 012-mcp-tools-v2 | simple-construction-bolt | 001–004 | Two new MCP tools fully implemented |
