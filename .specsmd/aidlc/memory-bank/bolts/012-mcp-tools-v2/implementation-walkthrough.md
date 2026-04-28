---
stage: implement
bolt: 012-mcp-tools-v2
created: 2026-04-24T11:30:00Z
---

## Implementation Walkthrough: MCP Tools v2

### Summary

Two new MCP tools — `describe_content` and `upload_content` — were added to `packages/mcp-server/`. They follow the existing tool pattern (Zod input schema, `ToolDefinition`, registered via `toolRegistry`). All errors return human-readable prose instead of stack traces, using a shared `mcpTextResponse()` helper.

### Completed Work

- [x] `packages/mcp-server/src/backend/types.ts` — `AnalysisResult` and `AnalysisResponse` types added
- [x] `packages/mcp-server/src/backend/client.ts` — `getAnalysis(apiKey, contentId)` and `uploadContent(apiKey, formData)` added; `uploadContent` uses raw fetch (not `call()`) because multipart FormData cannot have `Content-Type` pre-set — the browser/Node runtime sets the boundary automatically
- [x] `packages/mcp-server/src/tools/mcp-error.ts` — `mcpTextResponse(text)` helper; returns `{ content: [{ type: 'text', text }] }` for consistent LLM-readable soft-error responses
- [x] `packages/mcp-server/src/tools/describe-content.ts` — `describe_content` tool; 5 response branches: complete (prose), pending/processing (retry message), failed/unavailable (unavailable message), 403/401 (access error), network error (generic)
- [x] `packages/mcp-server/src/tools/upload-content.ts` — `upload_content` tool; size guard at 1,400,000 base64 chars; decodes to `ArrayBuffer` (not `Buffer`) for `Blob` compatibility; builds `FormData`; covers 400/401/403/413 and network errors
- [x] `packages/mcp-server/src/tools/index.ts` — `describeContentTool` and `uploadContentTool` added to `toolRegistry` (describe after get_link, upload after update_metadata)
- [x] `packages/mcp-server/test/server.test.ts` — Updated tool count from 7 to 9 and added both new tool names to the expected order assertion

### Key Decisions

- **`mcpTextResponse` for soft errors, `throw` for hard errors**: Soft errors (analysis unavailable, file too large, access denied) return a user-facing message as a normal text result — not `isError: true`. Hard errors (unhandled exceptions) are caught by `server.ts` `errorResult()` and returned as `isError: true`. This matches how LLM clients parse tool results.
- **`uploadContent` bypasses `call()`**: The existing `call()` helper sets `Content-Type: application/json`, which would override the multipart boundary. Raw fetch with token from `getToken()` and 401-retry is implemented directly, mirroring the `call()` retry pattern.
- **`ArrayBuffer` for Blob**: `Buffer.from(...).buffer` has type `ArrayBufferLike` (could be `SharedArrayBuffer`), which TypeScript rejects as `BlobPart`. Using `.buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer` produces a plain `ArrayBuffer` that TypeScript accepts.
- **`kind` field included in upload schema**: The upload endpoint requires `kind` (IMAGE/DOCUMENT/CODE/TEXT/MARKDOWN). MCP clients must specify it — there is no server-side inference in this bolt.

### Deviations from Plan

- `mcp-error.ts` exports `mcpTextResponse` (not `mcpErrorResponse`) because the helper is used for both soft errors and non-error informational responses. Naming it "error" would be misleading for the pending/success cases.
