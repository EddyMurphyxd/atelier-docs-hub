---
intent: 003-non-technical-viewer-ux
phase: inception
status: complete
created: 2026-04-24T12:00:00Z
updated: 2026-04-24T12:00:00Z
---

# System Context: Non-Technical Viewer UX

## Actors

- **Viewer** (Human): Non-technical user (manager, HR, coach) who browses, reads, and reacts to content published by others. Primary beneficiary of this intent.
- **Creator** (Human): Uploads and publishes content; manages access grants. Shares content with viewers.
- **Admin** (Human): Manages users and teams. Creates users by email, assigns team memberships.
- **React Frontend** (System): Single-page application served via Vite/React. All changes in this intent are frontend-only, except comment author email (requires backend join).

## External Systems

| System | Direction | Data Exchanged | Notes |
|--------|-----------|----------------|-------|
| Backend REST API | Outbound | Comments (with authorId), grants, team memberships | Comment entity must be extended to include authorEmail |
| Prisma DB (via backend) | Inbound (to backend) | User email joined on comment.authorId | No direct frontend access |
| Browser Clipboard API | Outbound | Shareable URL string | Used for "Copy link" toast flow |
| Browser Dialog API (`<dialog>`) | Internal | N/A | Used for full-size content modal |

## Data Flows

### Inbound (to Frontend)
- `GET /content/:id/comments` → returns `Comment[]` — must include `authorEmail` after backend change
- `GET /me` or `/me/teams` → user's team memberships (for FR-8 team names display)
- `GET /content/:id/grants` → existing access grants (for SharingPanel)

### Outbound (from Frontend)
- `POST /content/:id/grants` → create grant by email (resolved server-side)
- `POST /content/:id/links` → generate shareable link
- `navigator.clipboard.writeText(url)` → copy to clipboard

## System Context Diagram

```mermaid
C4Context
    title System Context - 003-non-technical-viewer-ux

    Person(viewer, "Viewer", "Manager / HR / Coach browsing content")
    Person(creator, "Creator", "Publishes content, manages access")
    Person(admin, "Admin", "Manages users and teams by email")

    System(frontend, "React Frontend", "SPA: Browse, Detail, Sharing, Comments, Search")
    System_Ext(backend, "Backend API", "Hono REST API with Prisma + PostgreSQL")
    System_Ext(clipboard, "Browser Clipboard", "navigator.clipboard API")

    Rel(viewer, frontend, "Browses, reads, reacts, comments")
    Rel(creator, frontend, "Shares via email, generates links")
    Rel(admin, frontend, "Creates users by email, manages teams")
    Rel(frontend, backend, "REST API calls (comments, grants, links, teams)")
    Rel(frontend, clipboard, "Copy link to clipboard")
    Rel(backend, frontend, "Returns comment + authorEmail, grants, team names")
```

## Boundary Decisions

- **Backend changes are minimal**: Only two: (1) join `authorEmail` onto comment response, (2) resolve grant by email server-side (already partially exists via `lookupUserByEmail`).
- **No new libraries for toast**: Custom lightweight `<Toast>` component using ARIA live region.
- **No new libraries for icons**: Lucide React added as a dependency (small, tree-shakeable).
- **Modal for full-size preview**: Reuses existing `Modal.tsx` with a wider `max-w` override, not a new component.
- **Centered container**: Applied via a `<CenteredPage>` wrapper component shared across affected pages — avoids repetition.
