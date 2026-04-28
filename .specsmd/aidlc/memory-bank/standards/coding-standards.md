# Coding Standards

## Overview

TypeScript monorepo with strict-mode tsconfig, Prettier formatting, ESLint linting, and domain-specific Claude rules per package. Testing combines Vitest, Playwright, and agentic (LLM-as-judge) verification.

## Code Formatting

**Tool**: Prettier
**Key Settings**:
- Indent: 2 spaces
- Quotes: single
- Trailing commas: all
- Line length: 100 characters
- Semicolons: true

**Enforcement**: Pre-commit hook (lint-staged)

## Linting

**Tool**: ESLint
**Base Config**: `@typescript-eslint/recommended` (root, shared across packages)
**Strictness**: Balanced — `strict: true` in tsconfig, `any` as warning (not error)

**Key Rules**:
- `@typescript-eslint/no-explicit-any`: warn — discouraged but not blocked
- `no-unused-vars`: error
- `no-console`: warn in production packages
- Import ordering enforced via `eslint-plugin-import`

**Per-package overrides**: Each package (`apps/frontend`, `apps/backend`, `packages/mcp-server`) has its own `.eslintrc` extending the root config.

## Naming Conventions

| Element | Convention | Example |
|---------|------------|---------|
| Variables | camelCase | `userId`, `isActive` |
| Functions | camelCase | `getUserById` |
| Classes | PascalCase | `UserService` |
| Interfaces / Types | PascalCase | `User`, `ApiResponse` |
| Constants | UPPER_SNAKE_CASE | `MAX_RETRIES` |
| React components | PascalCase | `UserProfile.tsx` |
| React hooks | camelCase with `use` prefix | `useAuth.ts` |
| Utility files | kebab-case | `date-utils.ts` |
| Boolean vars | `is/has/can` prefix | `isLoading`, `hasAccess` |

## File Organization

**Pattern**: Per-package, by concern

**Backend (Hono) — Domain-Driven**:
```text
apps/backend/src/
  domain/          # Entities, value objects, domain errors
  application/     # Use cases, services
  infrastructure/  # DB (Prisma), S3, external clients
  api/             # Hono routes, middleware
```

**Frontend (Vite + React) — Feature-Based**:
```text
apps/frontend/src/
  features/        # auth/, objects/, comments/, etc.
    {feature}/
      components/
      hooks/
      api/
      types.ts
  shared/          # Reusable components, hooks, utils
```

**MCP Server — Type-Based**:
```text
packages/mcp-server/src/
  tools/           # MCP tool definitions
  resources/       # MCP resource definitions
  prompts/         # MCP prompt definitions
  utils/
```

**Conventions**:
- Tests: co-located as `{name}.test.ts` next to source file
- Types: co-located with feature or in `types.ts` at feature root
- Barrel exports: `index.ts` at feature/package boundaries only

## Testing Strategy

**Frameworks**: Vitest (unit + integration), Playwright (E2E)
**Coverage Target**: 50% unit coverage minimum

**Test Types**:

| Type | Tool | When to Use |
|------|------|-------------|
| Unit | Vitest | Individual functions, domain logic, hooks |
| Integration | Vitest | Module interactions, DB queries, API handlers |
| E2E | Playwright | Full user flows through the UI |
| Agentic (AI-generated) | Vitest + Claude | AI writes/expands tests during construction bolts |
| Agentic (LLM-as-judge) | Playwright + Claude | Semantic assertions on UI/API behavior, not just status codes |

**Conventions**:
- Test naming: `it('should {behavior} when {condition}')` 
- Test structure: Arrange-Act-Assert
- Mock strategy: mock at system boundaries (DB, external APIs, S3); avoid mocking internal domain logic
- Test files: co-located as `{name}.test.ts`

## Error Handling

**Pattern**: Custom domain error classes + `try/catch` for async + global middleware handler

**Custom Errors**: Yes — domain-specific error classes (e.g., `NotFoundError`, `UnauthorizedError`, `ValidationError`) defined in `domain/errors/`

**API Errors**: Structured JSON `{ code, message, details? }`, mapped to HTTP status in global Hono error middleware. Stack traces included in `development` only.

**Claude Rules (per-package)**:
- `apps/backend/CLAUDE.md` — backend error handling rules: throw domain errors from use cases, catch at API layer, map to HTTP responses
- `apps/frontend/CLAUDE.md` — frontend error handling rules: catch at feature boundary, surface user-friendly messages, use React Error Boundaries for component errors

## Logging

**Tool**: Pino
**Format**: Structured JSON (production), pretty-print (development)

**Levels**:

| Level | Usage |
|-------|-------|
| error | Unhandled failures, needs attention |
| warn | Unexpected but handled (e.g., deprecated usage) |
| info | Significant business events (auth, object upload, access changes) |
| debug | Detailed technical info, dev only |

**Rules**:
- Always log: API requests (method, path, status, duration), auth events, errors with context, correlation ID on every request
- Never log: passwords, tokens, API keys, PII (user email/name only with explicit audit trail)
- Correlation ID: injected via Hono middleware, propagated to all downstream logs
