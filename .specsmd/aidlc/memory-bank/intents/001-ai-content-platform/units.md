# Units: 001-ai-content-platform

## Overview

8 units across backend (domain-driven) and frontend (feature-based), standalone MCP server, and foundational dev-environment tooling.

## Units

| Unit | Type | Bolt Type | Stories | Bolt | Priority |
|------|------|-----------|---------|------|----------|
| 001-auth-service | backend/DDD | ddd-construction-bolt | 4 | 001-auth-service | Must |
| 002-content-service | backend/DDD | ddd-construction-bolt | 5 | 002-content-service | Must |
| 003-access-service | backend/DDD | ddd-construction-bolt | 7 | 003-access-service | Must |
| 004-interaction-service | backend/DDD | ddd-construction-bolt | 4 | 004-interaction-service | Must |
| 005-search-service | backend/DDD | ddd-construction-bolt | 5 | 005-search-service | Must (browse/search) / Should (embeddings) |
| 006-mcp-server | backend/simple | simple-construction-bolt | 4 | 006-mcp-server | Must |
| 007-ai-content-platform-ui | frontend/simple | simple-construction-bolt | 8 | 007-ai-content-platform-ui | Must |
| 008-dev-environment | tooling/simple | simple-construction-bolt | 6 | 008-dev-environment | Must |
| 009-ui-comments-reactions | frontend/simple | simple-construction-bolt | 5 | 009-ui-comments-reactions | Must |
| 010-mcp-connection-ux | frontend+backend/simple | simple-construction-bolt | 6 | 010-mcp-connection-ux | Must |

**Total: 54 stories across 10 bolts**

## Requirement-to-Unit Mapping

| FR | Unit |
|----|------|
| FR-1 (Upload & Publish) | 002-content-service |
| FR-2 (Browse & Search) | 005-search-service |
| FR-3 (Preview) | 002-content-service |
| FR-4 (Reactions & Comments) | 004-interaction-service |
| FR-5 (RBAC) | 003-access-service |
| FR-6 (Teams & Sharing) | 003-access-service |
| FR-7 (Auth) | 001-auth-service |
| FR-8 (MCP Server) | 006-mcp-server |
| FR-9 (Semantic Relations) | 005-search-service |
| All user-facing FRs | 007-ai-content-platform-ui |
| NFR-Testing (agentic E2E) + local development | 008-dev-environment |
| FR-4 (Reactions & Comments — UI) | 009-ui-comments-reactions |
| FR-8 (MCP API Key + Connection UX) | 010-mcp-connection-ux |

## Dependency Graph

```text
008-dev-environment ────────────────────────────────────────► All units (foundational tooling)

001-auth-service ──────────────────────────────────────────► All units
003-access-service ─────────────────────────────────────────► 002-content-service
                                                              ► 005-search-service
                                                              ► 006-mcp-server
                                                              ► 007-ai-content-platform-ui

002-content-service ────────────────────────────────────────► 004-interaction-service
                                                              ► 005-search-service
                                                              ► 006-mcp-server
                                                              ► 007-ai-content-platform-ui

004-interaction-service ────────────────────────────────────► 006-mcp-server
                                                              ► 007-ai-content-platform-ui

005-search-service ─────────────────────────────────────────► 006-mcp-server
                                                              ► 007-ai-content-platform-ui

006-mcp-server ─────────────────────────────────────────────► (external MCP hosts)
007-ai-content-platform-ui ─────────────────────────────────► (end users)
```

## Recommended Build Order

1. **008-dev-environment** — foundational tooling; unblocks local execution + AI E2E for everything else
2. **001-auth-service** — all units depend on it
3. **003-access-service** — depends on auth; content-service depends on it
4. **002-content-service** — depends on auth + access
5. **004-interaction-service** — depends on auth + access
6. **005-search-service** — depends on auth + access + content
7. **006-mcp-server** — depends on all backend units
8. **007-ai-content-platform-ui** — depends on all backend units (can start in parallel with 006)
