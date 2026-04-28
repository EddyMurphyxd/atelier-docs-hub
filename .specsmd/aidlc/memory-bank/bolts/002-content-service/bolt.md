---
id: 002-content-service
unit: 002-content-service
intent: 001-ai-content-platform
type: ddd-construction-bolt
status: complete
stories:
  - 001-upload-content
  - 002-publish-content
  - 003-preview-content
  - 004-update-metadata
  - 005-blob-integrity
created: 2026-04-20T00:00:00.000Z
started: 2026-04-21T16:30:00.000Z
completed: "2026-04-21T21:14:06Z"
current_stage: null
stages_completed:
  - name: model
    completed: 2026-04-21T16:35:00.000Z
    artifact: ddd-01-domain-model.md
  - name: design
    completed: 2026-04-21T16:42:00.000Z
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: 2026-04-21T16:48:00.000Z
    artifact: skipped-no-adr-worthy-decisions
  - name: implement
    completed: 2026-04-22T00:10:00.000Z
    artifact: implementation-walkthrough.md
requires_bolts:
  - 001-auth-service
  - 003-access-service
enables_bolts:
  - 004-interaction-service
  - 005-search-service
  - 006-mcp-server
  - 007-ai-content-platform-ui
requires_units: []
blocks: false
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 002-content-service

## Overview

Implement the content domain: file upload to S3, metadata storage, publish workflow, pre-signed preview URLs, and BLOB integrity via checksums and versioning.

## Objective

Deliver a complete content lifecycle — upload, publish, preview — with security (private S3, pre-signed URLs) and integrity (checksums, S3 versioning).

## Stories Included

- **001-upload-content**: Creator uploads file with metadata (Must)
- **002-publish-content**: Creator publishes content to team visibility (Must)
- **003-preview-content**: User previews content inline via pre-signed URL (Must)
- **004-update-metadata**: Creator updates content metadata (Must)
- **005-blob-integrity**: S3 checksum + versioning ensures BLOB integrity (Must)

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- [ ] **1. Domain Model**: Pending → ddd-01-domain-model.md
- [ ] **2. Technical Design**: Pending → ddd-02-technical-design.md
- [ ] **3. Implement**: Pending → src/apps/backend/src/domain/content/
- [ ] **4. Test**: Pending → ddd-03-test-report.md

## Dependencies

### Requires
- 001-auth-service (JWT middleware)
- 003-access-service (publish triggers default team visibility)

### Enables
- 004-interaction-service (needs contentId)
- 005-search-service (needs published content)
- 006-mcp-server (publish_content, get_content tools)
- 007-ai-content-platform-ui (upload + detail pages)

## Success Criteria

- [ ] Files upload to private S3 with progress tracking
- [ ] Pre-signed URLs work and expire correctly
- [ ] Unauthorized preview returns 403
- [ ] Checksums stored and verified
- [ ] Tests passing (> 50% coverage)
