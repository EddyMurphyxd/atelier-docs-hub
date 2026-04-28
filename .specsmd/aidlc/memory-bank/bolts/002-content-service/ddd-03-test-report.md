---
stage: test
bolt: 002-content-service
created: 2026-04-22T00:15:00Z
---

## Test Report: content-service

### Summary

- **Total Tests**: 160 passed / 160 (22 test files)
- **New Tests (this bolt)**: 22 across 3 files
- **Statement Coverage**: 85%
- **Branch Coverage**: 89%
- **Function Coverage**: 93%
- **Typecheck**: Clean (0 errors)

### New Test Files

| File | Tests | Layer | Focus |
|---|---|---|---|
| `upload-content.use-case.test.ts` | 5 | Application | File size guard, MIME validation, checksum encoding, tags |
| `publish-content.use-case.test.ts` | 5 | Application | Publish workflow, already-published guard, ownership, admin override |
| `content.http.test.ts` | 12 | HTTP Integration | Full Hono stack — upload, publish, preview, update, list |

### HTTP Integration Test Coverage (`content.http.test.ts`)

**Upload:**
- 201 on valid upload by Creator
- 403 when Reviewer attempts upload
- 400 on invalid `kind` value

**Publish:**
- 200 on Creator publishing own content; `publishedAt` set, `embeddingPending = true`
- Access service notified with `contentId` after publish
- 409 on second publish attempt (already published)
- 404 for non-existent content

**Preview:**
- 200 Admin gets pre-signed URL with S3 URL and `expiresAt`
- 403 when user has no access grant

**Update Metadata:**
- 200 Creator updates title and tags
- 403 when Reviewer attempts update

**List:**
- 200 empty list for new user
- 200 returns 2 items after 2 uploads

### Acceptance Criteria Validation

| Story | Criterion | Status |
|---|---|---|
| 001-upload-content | Creator uploads → 201 with checksum | ✅ |
| 001-upload-content | File too large → FileTooLargeError | ✅ |
| 001-upload-content | MIME mismatch → InvalidContentTypeError | ✅ |
| 001-upload-content | Reviewer blocked → 403 | ✅ |
| 002-publish-content | Creator publishes → 200 with publishedAt | ✅ |
| 002-publish-content | Already published → 409 | ✅ |
| 002-publish-content | Default team visibility triggered (accessClient called) | ✅ |
| 002-publish-content | embeddingPending set to true on publish | ✅ |
| 003-preview-content | Admin gets pre-signed URL | ✅ |
| 003-preview-content | No access → 403 | ✅ |
| 004-update-metadata | Creator updates title/tags → 200 | ✅ |
| 004-update-metadata | Reviewer blocked → 403 | ✅ |
| 005-blob-integrity | SHA-256 checksum computed and stored | ✅ |
| 005-blob-integrity | ChecksumSHA256 sent as base64 to S3 | ✅ |

### Bugs Found and Fixed During Testing

1. **`shareable-link.service.test.ts` had a pre-existing `Object possibly undefined` TS error** on `mock.calls[0][0]` — fixed with non-null assertion (`[0]!`) to pass strict typecheck
2. **`Content` schema missing `tags`, `checksum`, `embeddingPending`** — added migration `20260421165000_add_content_fields` and regenerated Prisma client before tests could compile

### Notes

- `AwsS3Client` (real AWS SDK path) is not exercised with a real S3 endpoint — `InMemoryS3Client` in HTTP tests validates the same interface contract without network dependency
- `domain/content/ports/` files score 0% coverage — they contain only type declarations with no executable statements
- `AccessChecker` SQL union path (003-access-service) scores 0% — tested via `InMemoryAccessChecker` substitution as established in the access-service bolt
