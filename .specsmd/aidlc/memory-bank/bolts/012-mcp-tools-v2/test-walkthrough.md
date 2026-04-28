---
stage: test
bolt: 012-mcp-tools-v2
created: 2026-04-24T12:00:00Z
---

## Test Report: MCP Tools v2

### Summary

- **New tests**: 11/11 passed
- **Regression**: 1 pre-existing test updated (server.test.ts tool count: 7 → 9) — not a regression, expected update
- **All other pre-existing tests**: 26/26 still passing (37 total across 7 files)

### Test Files

- [x] `packages/mcp-server/test/describe-content.test.ts` — 7 tests covering all status branches: complete (formatted prose), pending (retry message), processing (retry message), failed (unavailable message), unavailable (unavailable message), 403 error (access denied), network error (generic message)
- [x] `packages/mcp-server/test/upload-content.test.ts` — 4 tests: happy path (returns success message with content ID), size guard rejection (no backend call made), backend 400 error (descriptive message), network failure (generic message)
- [x] `packages/mcp-server/test/server.test.ts` — Updated tool count assertion from 7 to 9; added `describe_content` and `upload_content` to expected order list; all 6 tests pass

### Acceptance Criteria Validation

- ✅ **`describe_content` listed in tool registry with correct JSON Schema**: Registered via `toolRegistry`; `inputSchema: { id: z.string() }`; confirmed by `server.test.ts` `listTools()` assertion
- ✅ **`describe_content` returns prose for complete analysis**: `describe-content.test.ts` happy path — title, description, and comma-separated tags in text block
- ✅ **`describe_content` returns retry message for pending/processing**: Both states covered; message matches `/in progress/i`
- ✅ **`describe_content` returns unavailable for failed/unavailable**: Both states covered; message matches `/not available/i`
- ✅ **`describe_content` returns LLM-readable error on 403/network failure**: BackendError(403) → access denied; Error('ECONNREFUSED') → generic retrieval error
- ✅ **`upload_content` listed in tool registry**: Confirmed by `server.test.ts` `listTools()` assertion
- ✅ **`upload_content` returns success message with content ID**: Happy path confirmed; message includes `c123` and "AI analysis is in progress"
- ✅ **`upload_content` rejects payload > 1.4 MB base64 without calling backend**: Size guard test confirms `uploadContent` mock not called
- ✅ **`upload_content` propagates backend errors as human-readable messages**: 400 → "Upload rejected: …"; network failure → "Upload failed"
- ✅ **All errors return LLM-readable prose, not stack traces**: All error branches return `mcpTextResponse(...)` — no raw `Error` objects exposed

### Issues Found

- **TypeScript `BlobPart` incompatibility**: `Buffer.from(...) as Blob` fails at compile time because `Buffer.buffer` has type `ArrayBufferLike`. Fixed by using `.buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer`. Caught by `tsc --noEmit` before tests ran.
- **`server.test.ts` tool count was hardcoded**: Expected 7, got 9. Updated the test to reflect the new count and order — this is an intentional test maintenance update, not a regression.

### Notes

- `story 003-upload-triggers-analysis` is verified by design — `upload_content` posts to `POST /api/v1/content`, the same route the UI uses, which already calls `enqueueAnalysis()` after save. No MCP-specific queue code was needed.
- `story 004-mcp-tools-v2-error-messages` is covered across all branches in both tool tests; all errors are prose strings suitable for LLM consumption.
