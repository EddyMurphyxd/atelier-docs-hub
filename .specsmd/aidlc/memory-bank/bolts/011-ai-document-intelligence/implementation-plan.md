---
stage: plan
bolt: 011-ai-document-intelligence
created: 2026-04-24T09:30:00Z
---

## Implementation Plan: AI Document Intelligence

### Objective

Introduce an async AI analysis pipeline that enriches every uploaded content item with a Bedrock-generated description, tags, and suggested title. No new infrastructure: the job queue runs in the existing PostgreSQL RDS via pg-boss. Results surface in a new "Brief Analysis" section on the content detail page and as editable suggestions on the upload/edit form.

---

### Deliverables

**Backend**

1. **Prisma migration** — new `ContentAnalysis` model in `schema.prisma`
2. **Domain port** — `IAnalysisRepository` interface
3. **Application layer** — `EnqueueAnalysisUseCase` + `GetAnalysisUseCase`
4. **Infrastructure** — `PrismaAnalysisRepository` + `BedrockAnalysisWorker` + `PgBossQueue`
5. **Composition root** — `composeAnalysis()` wires everything; `UploadContentUseCase` extended to call `enqueueAnalysis()` after saving
6. **API route** — `GET /api/v1/content/:id/analysis` (protected by existing JWT + access middleware)
7. **Worker bootstrap** — started in `src/index.ts` alongside the Hono server

**Frontend**

8. **API client** — `apps/frontend/src/features/analysis/api.ts` — `getAnalysis(id)`
9. **Hook** — `useAnalysis(contentId)` — polls every 3s while status is `pending`/`processing`
10. **Component** — `BriefAnalysisSection` — renders in 3 states: spinner, result, unavailable
11. **Integration** — mount `BriefAnalysisSection` in `ContentDetailPage.tsx` below file preview
12. **Upload form pre-fill** — extend `UploadPage.tsx` to show AI suggestion row for description and tags

---

### Dependencies

- `pg-boss` (v10): PostgreSQL-backed job queue — add to `@ai-content/backend` package.json
- `@aws-sdk/client-bedrock-runtime`: already a common pattern in codebase (Bedrock Titan Embed exists) — add to backend
- No new AWS infrastructure — pg-boss writes to a dedicated schema in the existing RDS instance
- Frontend: no new packages (TanStack Query polling built-in via `refetchInterval`)

---

### Technical Approach

#### Database schema addition (Prisma)

```
model ContentAnalysis {
  contentId        String   @id
  status           String   @default("pending")   // pending | processing | complete | failed
  aiDescription    String?
  aiTags           String[]
  aiSuggestedTitle String?
  attempts         Int      @default(0)
  failureReason    String?
  createdAt        DateTime @default(now())
  completedAt      DateTime?
  content          Content  @relation(fields: [contentId], references: [id], onDelete: Cascade)
}
```

Add `analysis ContentAnalysis?` back-relation to `Content` model.

#### Queue architecture (pg-boss)

- Queue name: `content-analysis`
- Job payload: `{ contentId, s3Key, mimeType, contentKind }`
- `singletonKey: contentId` — prevents duplicate jobs
- `retryLimit: 3, retryDelay: 30, retryBackoff: true`
- Worker concurrency: 2 (configurable via `ANALYSIS_WORKER_CONCURRENCY` env var)

#### Bedrock call strategy

| Content kind | Input method | Notes |
|---|---|---|
| IMAGE | base64 image block | Supported: jpg, png, gif, webp |
| DOCUMENT (PDF) | base64 document block | Supported by Claude 3.5 Sonnet |
| TEXT / MARKDOWN / CODE | text block | UTF-8 string; no base64 needed |

Files > 10MB: fetch only the first 10MB from S3 (range request), log warning.

Prompt template (system-level):
> "Analyse this content and respond ONLY with a valid JSON object in this exact format:
> `{"description":"...","tags":["..."],"suggestedTitle":"..."}`
> description: 1–3 concise sentences. tags: 3–7 relevant keywords. suggestedTitle: a clear title (max 80 chars)."

Parse response defensively: extract JSON from response text; on parse failure store raw text, mark complete.

#### API route

```
GET /api/v1/content/:id/analysis
→ jwtMiddleware → accessCheckMiddleware → GetAnalysisUseCase
← 200 { status, result: { description, tags, suggestedTitle } | null, reason? }
```

No polling on the backend — clients poll this endpoint.

#### Frontend polling

`useAnalysis(contentId)` wraps `useQuery` with:
- `refetchInterval: (data) => data?.status === 'pending' || data?.status === 'processing' ? 3000 : false`
- Stops automatically when `complete` or `failed`

#### Upload integration

`UploadContentUseCase.execute()` — after `this.repo.save(...)` returns the content row:
```ts
// fire-and-forget: never throw, never await
this.analysisQueue.enqueue(content.id, content.s3Key, content.mimeType, content.kind)
  .catch(err => logger.warn({ err }, 'Failed to enqueue analysis job'));
```

---

### File Structure

```
apps/backend/src/
  application/analysis/
    enqueue-analysis.use-case.ts
    get-analysis.use-case.ts
  domain/analysis/
    ports/
      analysis.repository.ts     (IAnalysisRepository interface)
      analysis.queue.ts          (IAnalysisQueue interface)
  infrastructure/analysis/
    repositories/
      prisma-analysis.repository.ts
    bedrock/
      bedrock-analysis.worker.ts
    queue/
      pg-boss.queue.ts
    composition-root.ts

apps/frontend/src/features/analysis/
  api.ts
  hooks/useAnalysis.ts
  components/BriefAnalysisSection.tsx
  components/BriefAnalysisSection.test.tsx
  index.ts
```

---

### Acceptance Criteria

- [ ] Upload HTTP response returns before analysis starts (fire-and-forget enqueue)
- [ ] `ContentAnalysis` row created with `status=pending` on every upload
- [ ] Worker updates status to `processing` then `complete` after Bedrock returns
- [ ] Retries up to 3 times on Bedrock errors; sets `failed` after max retries
- [ ] `GET /api/v1/content/:id/analysis` returns correct status/result in all 4 states
- [ ] `BriefAnalysisSection` shows spinner while pending, result when complete, graceful message when failed
- [ ] Upload form shows AI suggestion row for description and tags on re-edit when analysis is complete
- [ ] Files > 10MB are handled without crashing the worker (truncate to 10MB, log warning)
- [ ] Unsupported MIME types handled gracefully (job enqueued, worker sets `failed` with reason)
