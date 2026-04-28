---
stage: implement
bolt: 011-ai-document-intelligence
created: 2026-04-24T10:30:00Z
---

## Implementation Walkthrough: AI Document Intelligence

### Summary

An async AI analysis pipeline was added to the platform. After every content upload the system enqueues a pg-boss job, a background worker fetches the file from S3 and calls Bedrock Claude 3.5 Sonnet (multimodal), and the AI-generated result is stored and surfaced via a new API endpoint and a "Brief Analysis" UI section on the content detail page.

### Structure Overview

Backend follows the existing DDD layering: domain ports define contracts, application use cases orchestrate them, infrastructure provides implementations. The analysis pipeline is isolated in its own sub-tree (`domain/analysis/`, `application/analysis/`, `infrastructure/analysis/`) and wired through a new `composeAnalysis()` composition root that is started before the HTTP server. The Hono API route is registered in `app.ts`. The frontend is a self-contained feature module under `features/analysis/`.

### Completed Work

- [x] `packages/db/prisma/schema.prisma` — `ContentAnalysis` model added (status, aiDescription, aiTags, aiSuggestedTitle, attempts, failureReason, completedAt)
- [x] `apps/backend/src/domain/analysis/ports/analysis.repository.ts` — `IAnalysisRepository` interface with create, find, setProcessing, setComplete, setFailed, incrementAttempts
- [x] `apps/backend/src/domain/analysis/ports/analysis.queue.ts` — `IAnalysisQueue` interface with enqueue and startWorker
- [x] `apps/backend/src/application/analysis/enqueue-analysis.use-case.ts` — creates the DB row then fire-and-forget enqueues the job
- [x] `apps/backend/src/application/analysis/get-analysis.use-case.ts` — maps a DB record to the API response shape (pending/processing/complete/failed/unavailable)
- [x] `apps/backend/src/infrastructure/analysis/repositories/prisma-analysis.repository.ts` — Prisma implementation of `IAnalysisRepository`
- [x] `apps/backend/src/infrastructure/analysis/queue/pg-boss.queue.ts` — pg-boss v10 queue with singletonKey per contentId, retryLimit 3, retryBackoff
- [x] `apps/backend/src/infrastructure/analysis/bedrock/bedrock-analysis.worker.ts` — Bedrock Claude 3.5 Sonnet multimodal worker; routes IMAGE → base64 image block, PDF → base64 document block, TEXT/CODE/MARKDOWN → plain text block; 10MB range-request cap; defensive JSON parse with fallback
- [x] `apps/backend/src/infrastructure/analysis/composition-root.ts` — starts pg-boss, registers worker, wires use cases; async function called before HTTP server starts
- [x] `apps/backend/src/domain/content/ports/s3-client.ts` — `getObject(key, rangeBytes?)` added to interface
- [x] `apps/backend/src/infrastructure/content/s3/aws-s3-client.ts` — `getObject` implemented using S3 range request
- [x] `apps/backend/src/application/content/upload-content.use-case.ts` — optional `enqueueAnalysis` dependency; fires enqueue after `repo.save()` with `.catch()` guard
- [x] `apps/backend/src/infrastructure/content/composition-root.ts` — accepts optional `enqueueAnalysis` and passes it to `UploadContentUseCase`
- [x] `apps/backend/src/api/analysis/analysis.routes.ts` — `GET /api/v1/content/:id/analysis`; protected by the upstream JWT middleware in `app.ts`
- [x] `apps/backend/src/app.ts` — imports and mounts analysis routes; accepts optional `AnalysisDeps`
- [x] `apps/backend/src/index.ts` — `await composeAnalysis(prisma, s3)` before content wiring; passes `analysis.enqueue` to `composeContent`
- [x] `apps/frontend/src/features/analysis/api.ts` — `getAnalysis(contentId)` API client
- [x] `apps/frontend/src/features/analysis/hooks/useAnalysis.ts` — `useQuery` with `refetchInterval` polling every 3s while pending/processing
- [x] `apps/frontend/src/features/analysis/components/BriefAnalysisSection.tsx` — renders spinner, result (title/description/tags), or graceful failure; no render when unavailable
- [x] `apps/frontend/src/features/analysis/index.ts` — public barrel export
- [x] `apps/frontend/src/features/content/ContentDetailPage.tsx` — `<BriefAnalysisSection>` mounted below `<ContentPreview>`

### Key Decisions

- **pg-boss over Kafka/SQS**: Zero new infrastructure; runs in existing RDS. `singletonKey: contentId` prevents duplicate jobs on double-upload.
- **fire-and-forget enqueue**: Upload use case never throws due to queue errors; failure logged as WARN with contentId.
- **getObject with rangeBytes**: Worker requests only `bytes=0-10485760` from S3 rather than fetching the full file and slicing in memory — more efficient for large files.
- **`enqueueAnalysis` optional on UploadContentUseCase**: Preserves backward compatibility with existing tests that don't inject the queue.
- **Defensive Bedrock JSON parse**: If the model returns prose instead of JSON (e.g., on retries), the raw text is stored as description rather than crashing the worker.

### Deviations from Plan

- `EnqueueAnalysisUseCase.execute()` uses `.catch()` on the enqueue call (not on the whole method), because `repo.create()` must succeed — only the queue enqueue is fire-and-forget. The plan implied both steps were fire-and-forget; this is more correct.
- `getObject` was added to `IS3Client` rather than creating a separate S3 port for analysis — the interface was already used by the Bedrock worker through the content module, keeping the dependency graph flat.

### Dependencies Added

- [x] `pg-boss@^10.1.7` — PostgreSQL-backed job queue
- [x] `@aws-sdk/client-bedrock-runtime@^3.1033.0` — Bedrock InvokeModel API

### Developer Notes

- The `composeAnalysis()` function is `async` and must be `await`ed in `index.ts` before `composeContent()` — the S3 client instance is shared between content and analysis.
- `pg-boss` creates its own `pgboss` schema in the database on first start — no manual migration needed.
- The Prisma `ContentAnalysis` model needs a migration (`prisma migrate dev`) before the worker can write records.
