---
id: 004-interaction-service
unit: 004-interaction-service
intent: 001-ai-content-platform
type: ddd-construction-bolt
status: complete
stories:
  - 001-react-to-content
  - 002-reaction-counts
  - 003-add-comment
  - 004-manage-comment
created: 2026-04-20T00:00:00Z
started: 2026-04-23T10:00:00Z
completed: 2026-04-23T11:50:00Z
current_stage: test
stages_completed:
  - name: model
    completed: 2026-04-23T10:15:00Z
    artifact: ddd-01-domain-model.md
  - name: design
    completed: 2026-04-23T10:30:00Z
    artifact: ddd-02-technical-design.md
  - name: implement
    completed: 2026-04-23T11:30:00Z
    artifact: src/domain/interaction/, src/application/interaction/, src/infrastructure/interaction/, src/api/interaction/
  - name: test
    completed: 2026-04-23T11:50:00Z
    artifact: 277 tests passing, 87% overall coverage, 100% interaction coverage

requires_bolts: [001-auth-service, 003-access-service]
enables_bolts: [006-mcp-server, 007-ai-content-platform-ui]
requires_units: []
blocks: false

complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 004-interaction-service

## Overview

Implement the interaction domain: emoji reactions (😍/👍/❓) with aggregate counts, and threaded markdown comments with edit/delete.

## Objective

Deliver collaborative engagement features — reactions and comments — scoped to content the user has access to.

## Stories Included

- **001-react-to-content**: User reacts to content with an emoji (Must)
- **002-reaction-counts**: Aggregate reaction counts displayed on content (Must)
- **003-add-comment**: User adds a comment or reply (Must)
- **004-manage-comment**: User edits or deletes own comment (Must)

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- [ ] **1. Domain Model**: Pending → ddd-01-domain-model.md
- [ ] **2. Technical Design**: Pending → ddd-02-technical-design.md
- [ ] **3. Implement**: Pending → src/apps/backend/src/domain/interaction/
- [ ] **4. Test**: Pending → ddd-03-test-report.md

## Dependencies

### Requires
- 001-auth-service (JWT middleware)
- 003-access-service (access check before interaction)

### Enables
- 006-mcp-server (get_comments, add_comment tools)
- 007-ai-content-platform-ui (reactions panel, comments thread)

## Success Criteria

- [ ] Reaction upsert replaces previous correctly
- [ ] Threaded comments render correctly
- [ ] Markdown sanitized (no XSS)
- [ ] Tests passing (> 50% coverage)
