# Trellix architecture

[Product requirements](PRD.md) · [Proposed roadmap](Roadmap.md) · [Setup and checks](AGENTS.md)

This document describes the implementation in this checkout. Trellix runs a Next.js application and a separate NestJS REST API. Both the Next.js server and the browser call Nest. PostgreSQL holds the project data. Clerk manages identities and sessions. Cloudinary stores uploaded files.

## Runtime boundaries

```mermaid
flowchart LR
    Browser[Browser] -->|Pages and navigation| Next[Next.js]
    Browser -->|Session| Clerk[Clerk]
    Next -->|Server reads with session token| API[NestJS API]
    Browser -->|Refetches and writes with session token| API
    Clerk -->|Signed webhooks| API
    Next -->|Account deletion| Clerk
    API -->|Prisma and pg| DB[(PostgreSQL)]
    API -->|File uploads| Media[Cloudinary]
```

| Boundary | Responsibilities and source |
| --- | --- |
| Web application | [App Router](apps/app/app), [route protection](apps/app/proxy.ts), [REST clients](apps/app/lib/api) and [TanStack Query hooks](apps/app/queries). Browser components handle input, dragging, drafts and immediate feedback. |
| REST API | [Bootstrap](apps/api/src/main.ts) configures Express, validation, error handling and the `/api` prefix. [Feature modules](apps/api/src/app.module.ts) group controllers and services. Local listening and the Vercel handler share initialization. |
| Persistence | The API's [Prisma schema](apps/api/prisma/schema.prisma) defines the product data. [PrismaService](apps/api/src/prisma/prisma.service.ts) uses the PostgreSQL adapter and a connection pool. Neon is the documented hosted setup. |
| Shared code | [Clerk wrappers](packages/clerk), [UI primitives](packages/design-system), [shared request schemas](packages/schemas/src) and [card positioning](packages/card-positioning/src) are pnpm workspace packages. The [Turbo configuration](turbo.json) defines task dependencies. |

Server loaders use `API_URL`. Browser helpers use `NEXT_PUBLIC_API_URL`. Each points at the Nest origin. The Next.js [backend health route](apps/app/app/api/backend-health/route.ts) calls Nest's `GET /api/health`. A successful probe confirms server reachability. It does not exercise browser connectivity, authenticated operations or a database query.

## Identity, provisioning and access

1. [Next.js proxy](apps/app/proxy.ts) leaves the landing page, sign-in, sign-up and the health probe public. It redirects signed-in visitors from the landing page to `/w`.
2. Clerk delivers signed events to [the webhook controller](apps/api/src/webhooks/webhooks.controller.ts). The [sync service](apps/api/src/webhooks/webhooks.service.ts) upserts the local user by `clerkUserId` and creates a workspace if the user owns none. Session verification and webhook delivery can finish in either order.
3. The [workspace layout](apps/app/app/%28workspace%29/layout.tsx) loads `GET /api/workspaces/mine`. A 404 or empty result shows the provisioning screen. Other failures show an error variant. Once ready, the shell provides workspace summaries, board summaries and user initials.
4. On protected endpoints, [ClerkAuthGuard](apps/api/src/auth/clerk-auth.guard.ts) verifies the session through the auth service. Board operations resolve the subject to a local user ID. Cards and their descendants can be scoped through the owning board's user.
5. [Account deletion in Next.js](apps/app/app/api/account/route.ts) removes the Clerk identity. The `user.deleted` webhook handles local deletion. Nest's separate `DELETE /api/users/me` acts on the database record directly.

**Current access gap.** The global Nest guard provides rate limiting. The [workspace controller](apps/api/src/workspaces/workspaces.controller.ts) omits the Clerk guard on the general collection read, individual read and delete. The corresponding [service methods](apps/api/src/workspaces/workspaces.service.ts) lack an owner predicate. The disabled workspace delete button offers no API protection. Owner isolation in [R1](PRD.md) remains an open requirement.

## Data model and response shapes

- A `User` owns workspaces and boards. A `Board` stores both `workspaceId` and `userId`. The [board service](apps/api/src/boards/boards.service.ts) checks workspace ownership before creation. Creating a board from a [template](apps/api/docs/board-templates.md) inserts the board, lists and cards in a single transaction.
- A `List` belongs to a board. A `Card` stores both `listId` and `boardId`. The destination list must belong to that board. Numeric `pos` determines order. Completion (`completed`) is independent of archival (`closed`) and list position.
- Cards have comments, checklists with ordered items, attachments, optional assignees and board-scoped labels. These relations describe storage capabilities. The UI exposes only a subset of the operations.
- Deleting a workspace cascades through its boards, lists and cards. Deleting a card removes its dependent rows. Deleting a database attachment row alone does not remove a Cloudinary asset.

| API read | Shape consumed by the web app |
| --- | --- |
| `GET /api/boards` | Open board summaries for dashboard filtering, starring, header search and switching. |
| `GET /api/boards/:key` | Ordered lists and cards with comments, checklist items and attachment counts. [Board normalization](apps/app/types/board-detail.ts) produces the client model. |
| `GET /api/cards/:key` | A card with its list, board and destination lists, full attachment records, comments, checklists, assignee and labels. [The route loader](apps/app/lib/api/cards/load-card-route.ts) derives the return link and dialog props. |

Request validation varies by endpoint. For example, board creation uses a decorated DTO and a local Zod schema, while list card positions use a shared schema. The [API guide](apps/api/AGENTS.md) maps the controllers, validators and error behavior.

## How edits reach both views

The board and card detail use separate reads. An in-board click opens the intercepted card route over the board. A direct visit to `/c/:key` renders the same dialog through a standalone page. Both obtain server props from the card loader.

1. The initial board response seeds [useBoardDetail](apps/app/queries/use-board-detail.ts). The query uses `["board", "detail", boardKey]` and a 60-second stale time. The key comes from the board URL.
2. [ListCard](apps/app/app/%28workspace%29/b/_components/ListCard/list-card.tsx) keeps a title draft and submits `name` on save. Both it and [CardBackTitle](apps/app/app/%28workspace%29/c/_components/CardBackTitle/card-back-title.tsx) optimistically toggle `completed`. Each restores the prior checkbox value on failure.
3. [updateCardClient](apps/app/lib/api/cards/update-card-client.ts) submits the changed fields to `PATCH /api/cards/:id`. [CardsService](apps/api/src/cards/cards.service.ts) resolves the owned card, validates any move destination and writes the patch.
4. The board applies the saved title or completion via callbacks. The dialog updates its panel state and calls `router.refresh()` to renew server props. Both paths invalidate board detail. The dialog derives the board key from the board's preferred short link, which can differ from an open UUID route.
5. [The drag hook](apps/app/app/%28workspace%29/b/_components/BoardList/use-board-lists-drag.ts) synchronizes local order, title and completion maps when its board fingerprint changes. [The card data hook](apps/app/app/%28workspace%29/b/_components/BoardList/use-board-lists-card-data.ts) derives badges, covers and navigation from the query's lists.

This explains why a successful PATCH can coexist with stale UI. Inspect the request result, active query key, server props and local maps independently. Updates propagate through requests and refetching. The board has no live subscription transport.

## Operations spanning multiple changes

| Operation | Persistence and failure boundary |
| --- | --- |
| Drag a card | The drag hook snapshots local order. [Position calculation](apps/app/lib/board/card-list-pos.ts) chooses a single-card PATCH or a list-wide reorder. [The mutation](apps/app/queries/use-move-card.ts) snapshots and replaces cached data, rolls back on failure and invalidates on settlement. Bulk reorder only updates existing members' positions. A cross-list move needing rebalancing also needs a membership change. |
| Copy a card | [CopyCardPopover](apps/app/app/%28workspace%29/b/_components/CopyCardPopover/copy-card-popover.tsx) creates the card, then optionally creates checklists and items through additional requests. A later failure can leave a partial copy. |
| Save a cover or attachment | [Cover upload](apps/app/queries/use-upload-card-cover.ts) receives a Cloudinary URL before a separate card PATCH. File attachments upload through Nest and store metadata on the card. Link attachments store a normalized URL. A database failure after upload can leave an unreferenced asset. |
| Edit checklist items | [CardBackChecklist](apps/app/app/%28workspace%29/c/_components/CardBackChecklist/card-back-checklist.tsx) changes component state locally. The [checklist API](apps/api/src/checklists) exists separately. Reloading can discard those edits. |

## AI-assisted planning boundaries

AI-assisted planning is a product direction. The current board workflow uses deterministic request handlers and has no planning model integration. [Roadmap feature 3.1](Roadmap.md#phase-3--ai-assisted-software-planning) defines the decision still needed before selecting a model or adding infrastructure.

- Keep provider credentials and sensitive operations on the server. Resolve the authenticated owner and permitted project context before preparing a request.
- Treat structured suggestions as untrusted input. Validate the shape, then check resource ownership and business rules using application code. A well-formed suggested card can still target the wrong board.
- Keep ordering, persistence and access decisions deterministic. For any approved write, use the same authorization and data-integrity checks as manual edits. Preserve the manual workflow when a provider is unavailable.

## Operational references

For local operations, see the [frontend guide](apps/app/AGENTS.md) and [API database notes](apps/api/README.md). Checked-in migrations cover only part of the current schema, which matters when reproducing the system on an empty database.
