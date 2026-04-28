---
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
phase: inception
status: complete
unit_type: frontend
default_bolt_type: simple-construction-bolt
created: 2026-04-20T00:00:00.000Z
updated: 2026-04-20T00:00:00.000Z
---

# Unit Brief: AI Content Platform UI

## Purpose

The Vite + React SPA providing all user-facing interactions: authentication, content browsing/search, upload, preview, reactions, comments, team management, and sharing. Must be polished and intuitive for non-technical users.

## Scope

### In Scope
- Login page (email + password; shareable link redirect flow)
- Content browse page (gallery/list, filters, pagination)
- Content detail page (preview, reactions, comments, related content panel)
- Upload page (file + metadata form, progress indicator)
- Sharing management (grant team/user access, generate shareable links)
- Team management page (Admin: create teams, assign users)
- User management page (Admin: create/deactivate users)
- Responsive design, professional appearance

### Out of Scope
- Backend logic (all via REST API)
- MCP server → 006-mcp-server
- Video/audio preview → future bolt
- Download → future bolt
- UX Guide / design system → defined post-Inception

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-1 | Upload UI: file + metadata form, progress, publish | Must |
| FR-2 | Browse UI: gallery/list, search, filters, pagination | Must |
| FR-3 | Preview UI: inline preview, related content panel | Must |
| FR-4 | Reactions UI + threaded comments | Must |
| FR-5 | Role-based UI (show/hide actions by role) | Must |
| FR-6 | Sharing UI: team/user grants, shareable link generation | Must |
| FR-7 | Login page, shareable link redirect flow | Must |

---

## Domain Concepts

### Key Pages / Features
| Page/Feature | Description |
|--------------|-------------|
| Login | Email + password, redirect-after-login support |
| Browse | Gallery/list view, search bar, filters sidebar, cursor pagination |
| Content Detail | File preview, reactions bar, comments thread, related content panel |
| Upload | Multi-step form: file upload (with progress) + metadata + publish |
| Sharing Management | Grant/revoke team and user access; generate time-limited links |
| Admin: Teams | Create teams, assign/remove members |
| Admin: Users | Create/deactivate users, assign roles |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 8 |
| Must Have | 8 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-login-page | User logs in and is redirected correctly | Must | Planned |
| 002-browse-page | User browses accessible content | Must | Planned |
| 003-content-detail-page | User views content detail with preview and interactions | Must | Planned |
| 004-upload-page | Creator uploads and publishes content | Must | Planned |
| 005-sharing-management | Creator manages access grants and shareable links | Must | Planned |
| 006-admin-team-management | Admin manages teams and members | Must | Planned |
| 007-admin-user-management | Admin manages users and roles | Must | Planned |
| 008-role-based-ui | UI shows/hides actions based on user role | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 001-auth-service | Login API, JWT storage |
| 002-content-service | Upload, preview, metadata APIs |
| 003-access-service | Teams, grants, shareable links APIs |
| 004-interaction-service | Reactions, comments APIs |
| 005-search-service | Browse, search, related content APIs |

### Depended By
| Unit | Reason |
|------|--------|
| None | Terminal unit (end-user facing) |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| AWS S3 + CloudFront | Static hosting | Low |
| Backend API | All data operations | Low |

---

## Technical Context

### Suggested Technology
- Vite + React + TypeScript
- TanStack Query (React Query) for server state
- React Router v6 for routing
- Tailwind CSS (pending UX Guide — use as default)
- React Hook Form + Zod for form validation
- Feature-based folder structure (per coding-standards)

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| Backend API | HTTP client (fetch / axios) | REST/JSON |

### Data Storage
| Data | Type | Notes |
|------|------|-------|
| JWT token | localStorage / httpOnly cookie | TBD with auth-service |
| UI state | React state / TanStack Query cache | In-memory |

---

## Constraints

- Must be intuitive for non-technical users (Marketing, Business Dev, Executives)
- Professional appearance — not a prototype look
- Responsive (desktop primary, mobile usable)
- Shareable link flow must be seamless (unauthenticated → login → redirect)
- Role-based rendering: Reviewer cannot see upload/share controls

---

## Success Criteria

### Functional
- [ ] All 7 pages/features functional and connected to API
- [ ] Upload progress shown for large files
- [ ] Shareable link redirect works end-to-end
- [ ] Role-based UI correctly shows/hides actions

### Non-Functional
- [ ] First Contentful Paint < 2s on standard connection
- [ ] Professional, polished visual appearance

### Quality
- [ ] Code coverage > 50%

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 007-ai-content-platform-ui | simple-construction-bolt | 001–008 | Full SPA implementation |
