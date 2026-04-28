---
id: 011-ai-document-intelligence
unit: 011-ai-document-intelligence
intent: 001-ai-content-platform
type: simple-construction-bolt
status: complete
stories:
  - 001-enqueue-analysis-on-upload
  - 002-bedrock-scan-worker
  - 003-analysis-status-api
  - 004-brief-analysis-ui
  - 005-upload-form-prefill
created: 2026-04-24T09:00:00Z
started: 2026-04-24T09:30:00Z
completed: null
current_stage: complete
stages_completed: [plan, implement, test]
completed: 2026-04-24T11:00:00Z

requires_bolts:
  - 002-content-service
enables_bolts:
  - 012-mcp-tools-v2
requires_units:
  - 002-content-service
  - 001-auth-service
blocks: false

complexity:
  avg_complexity: 2
  avg_uncertainty: 2
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 011-ai-document-intelligence

## Overview

Introduces an async AI analysis pipeline for all uploaded content. Uses AWS Bedrock Claude 3.5 Sonnet (multimodal) to generate a description, tags, and a suggested title for each content item. A pg-boss job queue (PostgreSQL-backed) handles async processing. Results are surfaced in a "Brief Analysis" section on the content detail page and as editable suggestions in the upload form.

## Objective

Implement the full pipeline: upload → enqueue → Bedrock scan → store result → API endpoint → UI surface. No new infrastructure — pg-boss runs on the existing RDS instance.

## Stories Included

- **001-enqueue-analysis-on-upload**: Analysis job enqueued after content upload (Must)
- **002-bedrock-scan-worker**: pg-boss worker calls Bedrock and saves result (Must)
- **003-analysis-status-api**: GET /api/v1/content/:id/analysis endpoint (Must)
- **004-brief-analysis-ui**: "Brief Analysis" section on content detail page (Must)
- **005-upload-form-prefill**: Upload form pre-populates AI suggestions on re-edit (Should)

## Bolt Type

**Type**: simple-construction-bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Implementation plan → `implementation-plan.md`
- [ ] **2. Implement**: Code → `apps/backend/src/features/analysis/` + `apps/frontend/src/features/analysis/`
- [ ] **3. Test & Verify**: Test report → `test-walkthrough.md`

## Dependencies

### Requires
- **002-content-service** (Required): Content record + S3 key must exist post-upload for enqueue

### Enables
- **012-mcp-tools-v2**: `describe_content` reads from the analysis API; `upload_content` triggers the same enqueue path

### Cross-Unit Dependencies
- **001-auth-service**: Auth middleware on analysis endpoint — Completed ✅
- **002-content-service**: Upload handler extended to call `enqueueAnalysis()` — Completed ✅

## Success Criteria

- [ ] Upload completes immediately; scan status shows `pending` → `complete` within 30s
- [ ] Bedrock processes image, PDF, text, and code content types
- [ ] "Brief Analysis" section renders correctly in all 3 states (pending, complete, failed)
- [ ] pg-boss retries 3x with exponential back-off on Bedrock errors
- [ ] No upload request fails due to queue errors

## Notes

- pg-boss chosen over Kafka/SQS: zero new infra, uses existing RDS, sufficient throughput for expected load
- Bedrock model: `anthropic.claude-3-5-sonnet-20241022-v2:0` (multimodal — handles images + PDFs)
- Files > 10MB: truncated to first 10MB before Bedrock call (logged)
- DB migration required: `content_analysis` table
