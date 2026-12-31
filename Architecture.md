# Trellix architecture

[Product requirements](PRD.md) · [Development roadmap](Roadmap.md) · [Setup and checks](AGENTS.md)

## Scope and evidence

This audit covers the [Version 1 PRD](PRD.md) on `codex/update-trellix-prd`, based on `0bd3bc1`. [AGENTS.md](AGENTS.md) governs the workflow, the PRD sets product scope, this file records technical findings and recommendations, and [Roadmap.md](Roadmap.md) records progress. Current behavior comes from the checked-out source and the checks below. Other worktrees and unmerged branches are outside this baseline.

**Decision for review.** Keep the existing Next.js, NestJS and Neon stack. Keep the workspace ownership checks in place. Preserve checklist identity before either new creation path. Prove safe local checkbox writes on disposable documents before enabling them on real files. The two new workflows share board persistence but have different rules about who can edit what.

## Current system

The [web manifest](apps/app/package.json) pins Next.js 16.0.10 and React 19.2.1. The [API manifest](apps/api/package.json) uses NestJS 11 and Prisma 7.1.0. The [root manifest](package.json) selects Node 24.x and pnpm 10.24.0.

Trellix runs a Next.js application and a separate NestJS REST API. Both the Next.js server and the browser call Nest. PostgreSQL holds the project data. Neon-managed Better Auth handles identities and sessions. Cloudinary stores uploaded files.

## Runtime boundaries

```mermaid
flowchart LR
    Browser[Browser] -->|Pages and navigation| Next[Next.js]
    Next -->|Session and sign-in| Auth[Neon Auth]
    Next -->|Server reads with session token| API[NestJS API]
    Browser -->|Refetches and writes with session token| API
    API -->|Signing keys| Auth
    Auth -->|Managed identity tables| DB
    API -->|Prisma and pg| DB[(PostgreSQL)]
    API -->|File uploads| Media[Cloudinary]
```

| Boundary | Responsibilities and source |
| --- | --- |
| Web application | [App Router](apps/app/app), [route protection](apps/app/proxy.ts), [REST clients](apps/app/lib/api) and [TanStack Query hooks](apps/app/queries). Browser components handle input, dragging, drafts and immediate feedback. |
| REST API | [Bootstrap](apps/api/src/main.ts) configures Express, validation, error handling and the `/api` prefix. [Feature modules](apps/api/src/app.module.ts) group controllers and services. Local listening and the Vercel handler share initialization. |
| Persistence | The API's [Prisma schema](apps/api/prisma/schema.prisma) defines the product data. [PrismaService](apps/api/src/prisma/prisma.service.ts) uses the PostgreSQL adapter and a connection pool. The local API points to Neon. |
| Shared code | [UI primitives](packages/design-system), [shared request schemas](packages/schemas/src) and [card positioning](packages/card-positioning/src) are pnpm workspace packages. The [Turbo configuration](turbo.json) defines task dependencies. |

Server loaders use `API_URL`. Browser helpers use `NEXT_PUBLIC_API_URL`. By default both point at the Nest origin. Protected Vercel previews can opt into a [same-origin rewrite](apps/api/docs/better-auth.md#vercel-rollout-and-rollback) by setting `NEXT_PUBLIC_API_URL=/backend`. [Server calls](apps/app/lib/api/fetch-nest.ts) restrict the deployment cookie to the configured frontend hosts and reject redirects. The Next.js [backend health route](apps/app/app/api/backend-health/route.ts) calls Nest's `GET /api/health`. A successful probe confirms server reachability. It does not exercise browser connectivity, authenticated operations or a database query.

## Identity, provisioning and access

1. [Next.js middleware](apps/app/proxy.ts) protects workspace routes. [Auth handlers](apps/app/app/api/auth/%5B...path%5D/route.ts) expose the managed service on the frontend origin. [Browser and server helpers](apps/app/lib/auth) obtain short-lived JWTs from the same session. Both call Nest with a bearer token.
2. [AuthGuard](apps/api/src/auth/auth.guard.ts) verifies the configured branch’s signature, issuer, audience, expiry, subject and role. [UsersService](apps/api/src/users/users.service.ts) checks the live, unbanned identity and resolves its unique `User.authUserId` mapping. The first request locks that identity row and creates the local user and default workspace in one transaction.
3. Ownership stays on `User.id`. An existing email blocks automatic provisioning. The [workspace shell](apps/app/app/%28workspace%29/layout.tsx) offers a one-time link on HTTP 409. Linking requires both sessions and matching email. The [migration guide](apps/api/docs/better-auth.md) describes rollback and removal of the legacy proof.
4. The [workspace controller](apps/api/src/workspaces/workspaces.controller.ts) protects every operation. The collection includes the owner’s workspaces and boards. `/mine` supplies lightweight summaries. Detail supports an ID or short link. Writes and deletes use IDs. All enforce the owner in the service. Missing credentials return 401 and foreign workspace IDs return 404. Board creation checks the destination owner.
5. [Account deletion](apps/app/app/api/account/route.ts) calls Nest. The managed identity, its sessions and the local user with dependent records are deleted in a single database transaction. There is no Clerk webhook receiver.

**Signup and recovery.** Password signup starts a session immediately. Disable mandatory verification and automatic sign-in and signup verification messages in Neon. The browser still checks email syntax. A supplied address is a contact field, never proof of ownership. The JWT subject selects the identity. The [link endpoint](apps/app/app/api/account/route.ts) also requires same-origin submission and a separately verified, fresh Clerk session for the original subject. Matching addresses only narrow the conditional update. A duplicate or disputed address must go through recovery, never automatic merging. Password reset still requires an inbox code and revokes managed sessions. An already minted JWT can outlive that revocation.

**Tradeoff.** This avoids a second auth server and asynchronous webhook provisioning. It couples account resolution, locking and deletion to Neon’s managed schema and permissions. Recheck those operations on each target branch. A signed JWT can remain valid after browser sign-out until expiry. Deleted or banned identities fail the live check.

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

## Current API contracts

Paths below are relative to `/api` on Nest. Next.js serves health, auth and account routes on the frontend origin. The original API audit used source inspection. Roadmap 1.4 records subsequent tests on isolated data.

| Resource | Existing contract | Consequence |
| --- | --- | --- |
| [Workspaces](apps/api/src/workspaces/workspaces.controller.ts) | All six routes require the authenticated owner. The collection includes boards and `/mine` returns summaries. | Both server and browser requests enforce the same ownership checks. |
| [Boards](apps/api/src/boards/boards.controller.ts) | `GET /board-templates` returns summaries. `POST /boards` accepts a name, workspace and optional template ID or background fields. GET accepts short link or ID. PATCH and DELETE expect the primary ID. | [Browser validation](apps/app/lib/api/boards/create-board-client.ts) sends a parsed union. Creation on Nest uses both a [DTO](apps/api/src/boards/dto/create-board.dto.ts) and [local schema](apps/api/src/boards/schemas/create-board.schema.ts). [PATCH mapping](apps/api/src/boards/dto/update-board-dto-to-prisma.ts) returns scalars that the client merges into detail. |
| [Lists](apps/api/src/lists) and [cards](apps/api/src/cards) | GET and POST under `/boards/:id/lists` or `/lists/:id/cards`. Individual resources support GET, PATCH and DELETE. `PATCH /lists/:id/cards/positions` takes `{cardIds}`. | Card lookup supports either key. Card PATCH can move within one board. Bulk positions expect existing list members. |
| [Checklists](apps/api/src/checklists) | GET and POST under `/cards/:id/checklists` and `/checklists/:id/items`. GET, PATCH and DELETE at `/checklists/:id` and `/checklist-items/:id`. | These nested collections use primary IDs. [Item PATCH](apps/api/src/checklists/dto/update-check-item.dto.ts) accepts name, position and completion. A connected board needs stricter rules. |
| [Comments](apps/api/src/comments), [files and links](apps/api/src/cards/cards.controller.ts) | Comments belong to cards and have individual read, update and delete routes. POST file or link at `/cards/:id/attachments` or its `/link` child. [Image upload](apps/api/src/uploads/uploads.controller.ts) is separate. | File limit 25 MiB, image limit 5 MiB. Comment author and uploader come from the session. Verify account access before external storage operations. |

The global validation pipe rejects extra DTO fields. [The Zod pipe](apps/api/src/common/pipes/zod-validation.pipe.ts) returns parsed data, which can omit unknown fields. [The active exception filter](apps/api/src/all-exceptions.filter.ts) wraps HTTP errors under `response`, maps Prisma validation failures to 422 and defaults other uncaught errors to 500. A missing record from `findFirstOrThrow` can therefore miss the card loader's expected 404. Test the HTTP boundary with the actual pipes and filter.

## Capability audit

**Verified** means a named check below exercised that behavior. **Implemented** means a code path exists but its complete user flow was not exercised. **Partial** identifies a concrete missing step. **Missing** means no product path was found. Risks inferred from source need regression tests before claiming reproduction.

| Area | Finding and evidence |
| --- | --- |
| Authentication and ownership | **Implemented and tested locally.** [Provisioning](apps/api/src/users/users.service.ts) locks the managed identity before creating a user and workspace. Two-owner tests covered denied reads, writes and deletion. Protected previews have been exercised. Google consent and a live two-session rehearsal remain open in [Roadmap 1.4](Roadmap.md#14--switch-from-clerk-to-better-auth). |
| Workspace and board management | **Implemented.** Dashboard profile edits, search, stars, manual creation, templates and closing exist. The [shell](apps/app/app/%28workspace%29/layout.tsx) passes the first workspace to the header while the [dashboard](apps/app/app/%28workspace%29/w/_components/workspace-dashboard/workspace-boards-dashboard.tsx) uses the selected one. Fetch errors can look like an empty grid. Verify creation from a second workspace. |
| Lists, cards and ordering | **Implemented, partial verification.** Tests cover quick add, click handling, optimistic creation and selected position calculations. [Reordering](apps/api/src/cards/cards.service.ts) checks length and membership, but a repeated member can replace another. The [shared schema](packages/schemas/src/card/reorder-list-cards.schema.ts) does not require unique IDs. Cross-list rebalancing needs an atomic membership and position update. |
| Completion and archive | **Partial.** Board summaries exclude closed boards. [List archive](apps/app/app/%28workspace%29/b/_components/ListHeader/archive-list-button.tsx) sets `closed`. The drag hook filters closed lists but includes closed cards, and its fingerprint omits both closed flags. A close-only change may leave a stale view. The [card menu](apps/app/app/%28workspace%29/b/_components/CardEditorPopover/card-editor-popover.tsx) offers deletion. There is no complete archive and restore workflow. |
| Multiple checklists | **Partial.** Prisma and both detail reads preserve many ordered checklists and items. [The dialog](apps/app/app/%28workspace%29/c/_components/CardBackChecklist/card-back-checklist.tsx) calls `flattenChecklists`, renders one group and edits local state. The board aggregates item progress. Keep group IDs and names through rendering, mutation and refetch. |
| Descriptions, comments, attachments, covers and dates | **Implemented, end-to-end unverified.** Rich text is rendered as HTML by [description](apps/app/app/%28workspace%29/c/_components/CardBackDescription/card-back-description.tsx) and [comment](apps/app/app/%28workspace%29/c/_components/Comments/card-back-comments.tsx) views. Establish a safe rendering policy before displaying imported or generated text. Attachment edit and removal are incomplete. |
| Labels, assignees and appearance | **Partial.** Relations exist. [Quick add](apps/app/app/%28workspace%29/c/_components/CardBackQuickAdd/card-back-quickadd.tsx) does not provide full management. Verify allowed assignees and narrow exposed relation fields. Background selection works at creation in source. [Change background](apps/app/app/%28workspace%29/b/_components/BoardMenuPopover/change-background-menu-button.tsx) has no action. |
| Assisted creation and connected boards | **Missing.** No active generation endpoint, methodology reader, refinement session, roadmap parser, connection model, sync protocol or board-wide roadmap progress. [The example AI package](packages/ai/lib/models.ts) configures a Vercel AI SDK provider. Neither product workspace declares it or the OpenAI Agents SDK. |
| Product polish | **Debt.** The root README still introduces next-forge. [The wordmark](apps/app/app/%28marketing%29/_components/brand-wordmark.tsx) defaults to Trellnode. Separate copy cleanup from renaming internal symbols. |

## Baseline and modernization

### Database and hosting

The local API connection hostname matches Neon. [Prisma configuration](apps/api/prisma.config.ts) and the runtime pool both consume `DATABASE_URL`. No provider migration is warranted. This establishes the local target only. The original audit did not inspect database contents, production settings or deployed endpoints. The subsequent migration rehearsal used an isolated branch. [The database notes](apps/api/README.md) describe the migration gap.

The [migration files](apps/api/prisma/migrations) create only User, Board, List, Card and Attachment. The identity migration adds a unique nullable auth UUID and makes the legacy ID optional. The initial board uses `ownerId`. Current Prisma uses `userId` and `workspaceId` and also expects Workspace, Label, Comment, Checklist, CheckItem and relationships. An empty-schema replay of all eight migrations on the isolated branch left six tables and twelve current foreign keys missing. This is a separate baseline gap from the additive identity upgrade. Before adding models, compare history, an empty disposable database and an authorized copy of an existing installation. Plan a backward-compatible baseline, backfills and rollback. Verify row counts, ownership and relations before switching reads. Keep production data out of this exercise.

The [Nest entry point](apps/api/src/main.ts) shares initialization between a local listener and a Vercel handler. [Nest packaging](apps/api/nest-cli.json) copies template JSON. The [Next configuration](apps/app/next.config.ts) transpiles workspace packages. [Storybook's Vercel file](apps/storybook/vercel.json) governs Storybook. Both Git-connected Vercel projects build production from main and automatically assign domains. The merge of PR #6 at `4b4ddd8` became the current production deployment for both projects. They deploy independently. Treat merging an incompatible auth change as a live release unless promotion has first been held and verified on both projects. Check host-specific origins, auth redirects, forwarded headers, CORS, pooled connection limits, function duration and stream buffering in staging. Local builds do not establish deployed behavior.

[Frontend configuration](apps/app/.env.example) requires both API origins, the Neon Auth URL and a private cookie secret. [API validation](apps/api/src/config/env.validation.ts) requires the same auth endpoint, its branch database, the frontend origin and storage credentials. Keep preview and production secrets separate. Follow the [migration guide](apps/api/docs/better-auth.md) for identity linking and rollback.

### What can be removed

The [workspace globs](pnpm-workspace.yaml), root [scripts](package.json), manifests and source imports inform these classifications. Removal remains proposed. No deletion or dependency upgrade is part of this audit.

| Classification | Evidence and minimum action |
| --- | --- |
| Keep for the product | `app` depends on `card-positioning`, `design-system`, `schemas` and `typescript-config`. The API needs `schemas` and the TS config. Positioning also uses schemas. The design system brings in observability. Preserve all five shared packages. Schemas export compiled files. |
| Keep for development | Storybook consumes the design system. Keep stories and public assets. Confirm publishing and regeneration before untracking static output. Apply the same caution to the API's generated Prisma client. |
| Candidate demo workspaces | No product imports found for `apps/performance-workshop`, `testing-lab`, `with-arcjet`, `with-optimization`, `with-seo` (package `with-jwt`) or `with-sse`. Five consume the design system. [Zone scripts](scripts/dev-zones.sh) still name Arcjet and optimization plus absent targets. Check Cursor guidance, independent deployments and training use before pruning. |
| Candidate template packages | Outside the product dependency tree are `ai`, `analytics`, `clerk`, `feature-flags`, `internationalization`, `next-config`, `notifications`, `prisma-neon`, `rate-limit`, `security`, `seo`, `storage` and `webhooks`. Feature flags consume analytics, Clerk and the design system. Webhooks consume Clerk. Decide the AI SDK first. Verify aliases, tooling, owners and external consumers before removing any package. |
| Stale tooling | Root `migrate` targets absent `packages/database`. Use API-local Prisma commands. Review template initialization scripts, obsolete zone filters and branding independently. Keep [seed data](apps/app/public/test-data/board-detail.sample.json) referenced by [the import script](apps/api/scripts/seed-board-from-json.ts). |

For each approved removal, isolate one dependency group, update scripts, workspace references and lockfile together, then check a fresh frozen install, affected type checks, tests, product builds and retained Storybook. Defer unrelated upgrades. No audit evidence requires a new framework or a new database.

## Verification record

The following results apply to the product workspaces at the audited revision. Checks ran on existing dependencies. Builds, tests and type checks used a temporary copy of tracked files, installed dependencies and compiled schemas. Production builds wrote only to that copy. The frontend received public Clerk and browser URL settings. No packages were installed, no live AI requests were made and no database mutations or schema operations against a database were run.

| Check | Result |
| --- | --- |
| `node --version`, `pnpm --version`, `pnpm exec node -v` | Node 24.22.1 and pnpm 10.24.0. The initial temporary shell selected Node 20.11.0 and Vitest hit an ESM loader error. Explicitly selecting the pinned Node 24 runtime resolved it. |
| `pnpm --filter app typecheck`, `pnpm --filter api typecheck`, `pnpm --filter @repo/schemas typecheck`, `pnpm --filter @repo/card-positioning typecheck` | All four passed. |
| `pnpm --filter app test:run` | 28 passed in nine files. [Dialog test](apps/app/app/%28workspace%29/c/_components/CardBack/trellnode-card-back-dialog.test.tsx) emitted title and description accessibility warnings. The [position tests](apps/app/__tests__/kanban-card-position.test.ts) cover first and last placement. No browser drag persistence proof. |
| `pnpm --filter api test` | Four passed in [one board mapper spec](apps/api/src/boards/dto/update-board-dto-to-prisma.spec.ts). No evidence of HTTP authorization, migrations or transaction coverage from this suite. |
| `pnpm --filter api exec prisma validate`, `pnpm --filter api build`, `pnpm --filter app build` | Passed. API regenerated its isolated client and packaged all four templates. `node -e "console.log(require('./apps/api/dist/boards/templates/registry.js').listBoardTemplateCatalog().length)"` returned 4. Next warned about old browser mapping data. |
| `curl -sS --max-time 8 -o /dev/null -w '%{http_code}' URL` | Existing listeners returned 200 for `http://localhost:3001/api/health` and `http://localhost:3005/api/backend-health`. `http://127.0.0.1:3005/api/backend-health` refused the connection. `lsof -nP -iTCP:3001 -iTCP:3005 -sTCP:LISTEN` showed the web listener on IPv6 loopback. This run does not explain every previous timeout. |
| `pnpm --filter app exec playwright test --project=chromium --reporter=list` | Blocked before assertions. Required Chromium 1200 binary missing. Matching Firefox and WebKit executables also absent. A separate headless check with installed Chrome via Playwright found “Organize work. Ship faster.” and zero matching App headings. [The existing spec](apps/app/e2e/home.spec.ts) expects App. |
| `biome check apps/app apps/api --max-diagnostics=none --reporter=json` | **Failed.** Existing Biome 2.3.8 on a source-only snapshot with [repo configuration](biome.jsonc) and Ultracite presets checked 357 files. 281 diagnostics comprise 130 lint, 87 format, 40 import order and 24 attribute order errors. Direct scans with dependencies were stopped after extended runs. Snapshot excludes generated clients, dependencies and build output. No fixes applied. |

For the source-only Biome run, use the paths from `git ls-files apps/app apps/api` excluding generated directories. Preserve the directory layout, root Biome config and ignore files. Resolve the same installed Ultracite presets. Treat this result as a baseline for comparison with a future full scan. No coverage percentage was measured.

No authenticated browser session, disposable integration database, live upload, production deployment or whole-monorepo compatibility run was used. Prior baseline evidence remains in roadmap 0.4. Static findings above are independent of those past results.

## Proposed Version 1 architecture

The following design and release strategy are proposals for review. Scope follows PRD §§7–15. Continue with two processes and the existing database. Separate creation **origin** from editing **authority**. Manual, template and AI-generated boards are ordinary editable boards. A roadmap connection changes authority over structure and progress.

```mermaid
flowchart TD
    Create[Create Board] --> Manual[Manual or template]
    Create --> Assisted[Generate with AI]
    Create --> Local[Connect Markdown locally]
    Assisted --> Agent[Nest planning service]
    Agent --> Validate[Validate ordered board plan]
    Manual --> Authorize[Authorize workspace]
    Validate --> Authorize
    Authorize --> Write[Transactional board creation]
    Local --> Parse[Read authorized file and preview]
    Parse --> Confirm[Confirm mapping]
    Confirm --> Sync[Owner check and reconciliation]
    Sync --> Projection[Connected board and source mappings]
    Write --> UI[Shared Kanban and card dialog]
    Projection --> UI
```

### Shared UI and persistence

Extend the existing [header creation menu](apps/app/app/%28workspace%29/w/_components/global-header/header-create-stacked-popover.tsx), dashboard tile and empty state with one accessible chooser. Show the destination workspace, icon, explanation, Back and Cancel. Keep templates inside manual creation. Explain local-only availability when hosted. Use the existing keyboard, focus, reduced-motion and responsive behavior. Reuse the card dialog for all modes.

Validate a bounded tree of names, optional safe descriptions and ordered child arrays. Keep database IDs, owner, positions and short links server-assigned. Extend the [template transaction pattern](apps/api/src/boards/boards.service.ts) to write all levels, including multiple checklists and items. The current [template format](apps/api/src/boards/templates/board-template.schema.ts) stops at cards. Introduce shared transaction helpers only where two paths actually need them. Preserve default colors and order, generate fresh short links and roll back the entire graph if a child fails. Return the saved board key and hydrate from the ordinary detail endpoint. Avoid one browser request per nested row.

| Proposed addition | Minimum durable state and invariants |
| --- | --- |
| Ordinary boards | Keep existing rows editable by default. Resolve connected status from an optional one-to-one connection. Add a revision for conflicting content edits or compare a server-computed snapshot of affected rows inside a transaction. A board's timestamp alone cannot detect a child edit. |
| RoadmapConnection | Unique board, workspace-scoped document identity, last accepted byte digest, mapping version, last successful sync time and status. Store only an opaque source reference. Permission and the local file handle stay on the device. Verify the board belongs to the workspace. |
| Roadmap mappings | Link each source node to exactly one list, card, checklist or item using constrained foreign keys. Record parent identity, feature number where present, source key, last accepted comparison data and archival state. Keep checkbox byte offsets specific to one document digest. Archive mappings and rows together. |
| Write receipt | Unique connection and request ID, target, desired value, base and expected digests, pending or applied state. Serialize outstanding writes per document. Retain enough information to resolve a lost response without storing full private files. |
| Planning run | Owner, workspace, idempotency key, request fingerprint, state, clarification count, usage, expiry and optional resulting board. Keep clarification context minimal and short-lived. Limit refinement to the owner and the initial session. |

Backfill existing boards as ordinary, keep existing URLs and add constraints after verifying data. A connected board returns its mode, allowed actions, last successful revision and progress in both detail shapes. Centralize authorization in Nest, including nested mutations, direct requests and reorder paths. Derive permissions from persisted relations. Reject changes to connected titles, descriptions, order, membership, deletion, archive and manual completion. Permit owner comments, attachments and appearance through scoped operations. Guard parent deletions and cascade paths. Use a dedicated checkbox flow. Hide unavailable controls in the UI and disable drag sensors for mapped content.

After a successful mutation, update or invalidate the active board cache, refresh server-rendered card props and reconcile local maps. Cover UUID and short-link aliases. Refresh server summaries when a board is created or renamed. Keep drafts and the last confirmed values on recoverable failures.

## Markdown synchronization

### Choosing the local file boundary

**Recommendation for evaluation.** Start with a browser-selected single file on an explicitly enabled local deployment. This matches the existing browser UI and avoids an API accepting arbitrary paths. Both Next and Nest must enforce local mode. Disable file operations by default, bind local services to loopback with explicit origins and reject hosted sync calls even when a client fabricates capabilities. Never expose the user's filesystem to a hosted server. Standard and AI creation continue on hosted deployments.

| Alternative | Advantages | Limits and decision |
| --- | --- | --- |
| Browser File System Access | User selects one file. [The picker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker) requires a secure context and has limited browser support. [Permission requests](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemHandle/requestPermission) require user activation. | Candidate for supported local browsers. Probe capabilities and reauthorize on user action. A handle and a hash cannot guarantee exclusion of an external editor. Gate writes on the safety experiment below. |
| Local NestJS | One local process could own parsing and writes, independent of browser picker support. | Requires a trustworthy local grant mechanism, loopback isolation, owner-bound opaque handles, path and symlink checks and serialization. [Node file operations](https://nodejs.org/docs/latest-v24.x/api/fs.html) need explicit coordination. Avoid accepting arbitrary client paths. Consider this if browser permissions or recovery prove insufficient. |
| Local companion | Can bridge an established browser UI and native file permissions. | Adds installation, pairing, updates and another trust boundary. Defer absent a demonstrated need. |
| Desktop shell | Native picker, device-local grants and more control over recovery. | Adds packaging, signing and distribution. Revisit only if required guarantees cannot be delivered on the web. |

Local access still matters when the API uses Neon. Explain before confirmation that mapped content will be stored in the configured database. Keep paths, unrelated text and file handles local. Send bounded document bytes only to the explicitly local parser when required, never to the model, logs or hosted endpoints. The browser is the file authority. Nest can validate submitted bytes and the derived diff, but cannot independently attest to a device write. A stronger guarantee would require a trusted local writer.

#### File access experiment

**4.1 decision.** Use the browser's single-file picker for read-only access. The [development page](apps/app/app/roadmap-file/page.tsx) lets a signed-in user check one Markdown file. The [reader](apps/app/lib/roadmaps/local-roadmap.ts) accepts a single `.md` or `.markdown` file up to 1 MiB. The [component](apps/app/app/roadmap-file/roadmap-file.tsx) displays its name and byte count. No file bytes, paths or handles go to the API or Neon. Feature 4.2 adds an in-memory preview. Before any future connection, disclose the mapped content that would go to Neon and require separate confirmation.

**Run locally.** The Better Auth proxy requires a session before the development page checks its origin. Use the same loopback hostname and port for sign-in, the trusted frontend origin, Nest's `APP_ORIGIN` and the local preview setting. The [isolated setup](apps/api/docs/better-auth.md#set-up-an-isolated-branch) uses localhost on port 3006. For example, run this from the repository root.

```sh
TRELLIX_LOCAL_ROADMAP_ORIGIN=http://localhost:3006 pnpm --filter app exec next dev --hostname localhost --port 3006
```

Visit `http://localhost:3006/roadmap-file` in a supported browser. Choose a disposable Markdown document. **Refresh preview** reads and parses a fresh snapshot on demand. **Clear selection** drops Trellix's in-memory reference. Browser permissions can be revoked separately through the site's file access controls. There is no file watcher or background refresh.

**Browser coverage.** Playwright served a synthetic page at `http://localhost:3005` without starting Next. Chrome 159 exposed the picker. Firefox 141 and WebKit 26 did not. These results describe the installed builds. If the picker is unavailable, the page explains that the browser lacks support. The local Nest option would need its own consent and renewal UI. A companion would need device pairing and revocation. A desktop app would need to renew native grants. None avoids the database disclosure or demonstrates safe external writes.

**Permission lifecycle.** Opening the picker requires a user gesture. Before each read, query read permission where supported. A pending prompt or denial stops the read. If access ends or the file goes missing, clear the selection and require a fresh choice. An identical replacement must still go through explicit confirmation in any future connection flow.

**Native check.** In a Chrome Dev guest session on macOS, the isolated component read a 30-byte fixture through the native picker. Chrome listed view access. Removing access stopped the next read. After selecting again and renaming the file on disk, the old selection reported it missing. Explicitly selecting the new name restored access. Clearing the selection returned the empty state. A byte comparison matched the original fixture. This check used the component on a temporary loopback port without signing into the app. The [page tests](apps/app/__tests__/roadmap-file-page.test.tsx) cover the Next page separately. The [reader tests](apps/app/__tests__/local-roadmap.test.ts) cover failure modes and fresh snapshots.

**Write experiment.** Reproduce with `pnpm --filter app test:run __tests__/roadmap-write-race.test.ts __tests__/local-roadmap.test.ts`. The [race tests](apps/app/__tests__/roadmap-write-race.test.ts) stage a replacement in a temporary directory and force an independent save at each boundary. They model filesystem behavior without writing to a user-selected document.

| Editor saves | Observed result | Required action |
| --- | --- | --- |
| Before the final comparison | Original bytes differ. The external change survives. | Stop and request Sync. |
| Between comparison and replacement | Replacement drops the editor's notes. Read-back still matches the staged bytes. | Reject this write strategy. |
| After replacement but before read-back | The new bytes differ from the expected result. | Reconcile before publishing progress. |

Chrome rejected a second exclusive writable stream with `NoModificationAllowedError` in origin-private storage. That check only covers competing browser streams. It gives no evidence of exclusion against an independent editor on a user-selected file.

**Hosted boundary.** After authentication the Next page returns 404 unless the server is running in development outside Vercel with an explicit [loopback origin](apps/app/lib/roadmaps/local-origin.ts) and matching request host. The browser separately checks development mode, a secure top-level window and exact origin equality. Production compilation disables both entry points even with a local origin configured. There is no Nest file route. Future API endpoints must enforce their own deployment policy and owner checks.

**Deployment checks.** The existing Vercel frontend returned 404 for `/roadmap-file` with and without a local claim. The existing API returned 200 for health and 404 on all five proposed POST routes below with synthetic local capability flags. An isolated production-mode Nest instance also returned those statuses with a stubbed database. These observations cover the current deployments. This branch was built locally and was not deployed. Repeat the checks after deployment and whenever a route is added.

### Parsing and identity

**4.2 implementation.** The [parser](apps/app/lib/roadmaps/parse-roadmap.ts) decodes the authorized UTF-8 snapshot in the browser. It uses the locked versions of mdast and the GitHub task-list extension for Markdown structure and source positions. The [preview](apps/app/app/roadmap-file/roadmap-preview.tsx) renders the result with React. Opening or refreshing the preview never calls a roadmap API, creates records or serializes changes back to disk.

- A project H1 precedes numbered phase H2s. Each numbered H3 becomes a card under the phase where it appears. IDs stay strings and retain document order. A named H4 starts a checklist. Direct tasks go into a default checklist. Empty phases remain visible.
- A unique explicit focus opens the matching card. The parser recognizes the Current Focus section and the bold focus line in PRD §10.3. A To Do Later H2 starts a separate section excluded from active progress.
- Invalid UTF-8 and documents missing the required structure produce errors. Duplicates stay visible with warnings. Nested tasks count once inside the parent checklist with indentation and a warning. Code blocks never contribute tasks. The preview supports inline code, emphasis and direct links. Only HTTP and HTTPS links are clickable. Relative paths display as text. Images use their alternative text and raw HTML is never executed.
- [Fixture tests](apps/app/__tests__/parse-roadmap.test.ts) read the live Trellix roadmap and the exact PRD §10.3 sample separately. The original audit measured 12 of 87 tasks complete. The expanded roadmap has more individual tasks. Tests count checked lines independently so routine progress changes do not invalidate the fixture.

**Future connection requirements.** Choose the destination in 4.3 and bind confirmation to the reviewed revision. A missing title, invalid input or suspiciously empty parse cannot replace a known good projection. For any later checkbox writer, convert offsets to byte positions against the original bytes. Preserve BOM, line endings, Unicode, comments and unrelated formatting. Never serialize the whole document to edit a checkbox.

- Compare local handles with [isSameEntry](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemHandle/isSameEntry) when available and retain an opaque connection identity scoped to user and workspace. Use a database uniqueness constraint for concurrent confirmations. A content digest detects revisions, not document identity. On lost device state, file relocation or a possible duplicate, offer explicit relinking and compare against existing connections. Do not silently create a second connection or bind identical copies.
- **Identity options.** Embedded stable IDs survive arbitrary renames but change the user's document. A database mapping preserves formatting but cannot disambiguate all edits. Deterministic matching is inexpensive for numbered headings and unchanged tasks but unsafe as a universal key. Start with mappings plus deterministic matching. Reserve embedded IDs for a separately approved format change.
- Match existing explicit IDs first, then unique feature numbers within the document, then unique unchanged nodes within matched parents. Reordering alone preserves identity. For duplicates, renumbering, ambiguous renames or moves, show old and new context and require a mapping choice. Never identify by line or task text alone. Preserve metadata through stable database IDs. Block dependent writes and archival while unresolved.

### Proposed local API and recovery

All paths below have the Nest `/api` prefix. Authenticate and verify owner and local availability on every call. Bound input size and nesting. Return 400 for malformed input, 401 for missing authentication, 404 for unavailable resources and 409 for conflicts with a recovery action. Keep raw documents out of errors.

| Request | Result |
| --- | --- |
| `POST /roadmaps/preview` with workspace, document and optional connection | Parse and return the summary, digest, proposed changes and conflicts without creating rows. |
| `POST /roadmaps/connect` with confirmed digest, workspace, source reference, document and request ID | Revalidate and create the board, connection and mappings atomically. Replaying the same request returns the same board. |
| `POST /roadmaps/:id/sync` with last accepted revision, current bytes and confirmed matches | On explicit Sync, compare with the last good mapping. Return unchanged for an identical revision. Otherwise apply the validated diff, archive confirmed removals, refresh totals and advance the successful revision in one transaction. |
| `POST /roadmaps/:id/checkbox` with item ID, desired boolean, request ID, base revision and freshly read bytes | Resolve exactly one mapped checkbox. Return a pending receipt, offset, expected marker and resulting digest. No completion is published yet. |
| `POST /roadmaps/:id/confirm` with receipt and reread bytes | Verify the exact expected result, apply completion and derived progress once, and return the saved revision. Replaying an applied receipt returns its result. |

```mermaid
sequenceDiagram
    participant U as Trellix UI
    participant F as Authorized file
    participant A as Local Nest API
    U->>F: Read current bytes
    U->>A: Prepare desired checkbox at known revision
    A-->>U: Receipt and exact one-byte edit or conflict
    U->>F: Recheck revision and write only if safe
    U->>F: Read back
    U->>A: Confirm receipt and observed bytes
    alt Expected revision
        A-->>U: Committed progress and new revision
    else Changed or uncertain
        A-->>U: Require reconciliation, keep last good snapshot
    end
```

**Critical decision before write access.** Serialize Trellix writers and request [exclusive writable access](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable) where supported. Recheck the original bytes immediately before committing a single marker change and verify the result after close. An external editor can still save between the check and replacement. A read-back catches some failures but cannot restore overwritten edits. Test with a simultaneous editor save on disposable files. If safe exclusion or conditional replacement cannot be established, keep write-back disabled for that environment and report the unmet Version 1 requirement. Never claim atomicity across a file and PostgreSQL.

| Failure | Required behavior |
| --- | --- |
| Permission revoked, document missing, malformed, or mapping uncertain | Mark the displayed snapshot stale with its last good time. Disable writes, retain all rows and offer reauthorization, relinking or conflict resolution. Never archive from a failed read. |
| Source differs before write | Abort the pending edit, restore the confirmed checkbox and request explicit Sync. Re-resolve identity before retrying. |
| File write fails or result is unknown | Keep a pending receipt until reread. Original digest means no change, expected digest means finalize, any other digest means reconcile. Never toggle blindly or overwrite newer content. |
| File succeeds, database commit or acknowledgment fails | Show pending reconciliation. Retry the same receipt against observed bytes. On restart, recover on explicit user action. An already committed request must not apply twice. |
| Database ahead of file | Only intent should commit first. If prior or interrupted work advanced the projection, mark stale and rebuild it from confirmed source bytes after resolving differences. Never force the database version onto disk. |
| Valid removal or return | Preview removals. Archive lists and cards with `closed` plus mapping state, tombstone checklists and items through mappings and exclude archived descendants on reads. Restore the same IDs when reliably matched. Preserve comments, attachments and metadata. |

### Progress and editing rules

Count each active mapped item once. Exclude archived ancestors and deferred work. Show completed over total plus one board percentage, compact per-phase counts, and an empty state for zero tasks. A connected card with at least one active item derives completion from all its active items. A card with none is unscored. Standard boards keep independent completion. Highlight only an explicit, uniquely resolved focus and link to that card. Hide completed cards or phases and show partial features through view filters without changing totals. Unreachable sources show last-known data with a stale indicator. No polling, automatic sync on open or AI is required.

## AI-assisted creation

**Recommendation.** Evaluate one TypeScript agent in a Nest planning module, with the database and filesystem outside its tool set. Use the [Agents SDK's typed output](https://openai.github.io/openai-agents-js/guides/agents/), [hosted search tool](https://openai.github.io/openai-agents-js/guides/tools/) and [stream events](https://openai.github.io/openai-agents-js/guides/streaming/) if a small compatibility test proves the Node 24, Nest CommonJS, schema, citation and deployment requirements. A direct Responses API implementation is a simpler fallback for a fixed workflow. Compare it with the existing unconnected AI SDK wrapper before adopting another dependency. No reason emerged for multiple agents, a crawler, a queue or a separate service.

1. **Start.** A full-screen, dismissible flow offers a greeting, editable examples and multiline input. `POST /api/planning/runs` accepts workspace ID, prompt and idempotency key. Authenticate, check ownership, size and budget, then bind a short-lived run to the owner. Keep user input on recoverable failures.
2. **Clarify.** A discriminated decision either proceeds or asks one round of up to three contextual questions. Support choices, free text and Decide for me. `POST /api/planning/runs/:id/answers` validates the outstanding question IDs and resumes once. Never hold a transaction or open HTTP request while awaiting the user.
3. **Plan.** Load a versioned, server-controlled methodology Markdown file only for software projects, separate from AGENTS.md and private roadmaps. Prefer phases, features, ordered tasks and verification. Let other projects use natural categories. Offer web search only for current or externally verifiable information. Disable it for sufficient prompts. Treat research as data, strip private context from search inputs and retain provider-backed [clickable inline citations](https://developers.openai.com/api/docs/guides/tools-web-search/) on relevant content.
4. **Stream.** Read a streaming response to each authenticated POST with browser fetch. Forward allowlisted status events such as clarification required, actual search started, organizing and saving. Never forward model reasoning or raw tool data. Wait for stream completion and validated final output before writing. Emit a terminal failure or a committed board key. `GET /api/planning/runs/:id` recovers a lost response. If a host buffers streams, use a bounded normal request with truthful pending status and test the host timeout before adding workers.
5. **Validate and persist.** Require a strict schema for title, ordered lists, cards, descriptions, checklists and items. Limit text and counts, reject unknown fields and unsafe URLs, verify citation references and separate optional fields from supported storage. Board description has no current column. Assign a default background color. Recheck access and commit the complete tree and run result atomically. Retry with the same key returns the original board. A different payload with that key conflicts. No partial board on refusal, timeout or invalid output.
6. **Refine.** Navigate directly to the saved board. A temporary panel submits an instruction, expected revision and request ID to `POST /api/planning/runs/:id/refinements`. Validate typed edit operations against current IDs on that generated board only. Reject stale or ambiguous targets, protect unrelated content and ask for confirmation before destructive changes. Apply the whole edit in a transaction. Failure retains the previous successful version. Finish, dismissal or expiry ends the refinement session and retains the editable board.

**Cost and privacy.** Keep provider credentials in Nest. Enforce configurable per-owner quotas, concurrency, timeouts, input and output limits, run turns, search allowance and a total cost ceiling. Reserve budget before provider calls and reconcile actual usage. Verify provider-side search caps separately from agent turn limits. Disable search when a hard limit cannot be enforced. Disable [SDK tracing](https://openai.github.io/openai-agents-js/guides/tracing/) until reviewed. Record only operational counts, timing, outcomes and opaque IDs. No private roadmap, secrets or unrelated board contents should reach an AI request. Keep live evaluations opt-in with a separate budget.

## Test and release strategy

- **Vitest.** Extend [frontend tests](apps/app/vitest.config.ts) and [API specs](apps/api/vitest.config.ts). Cover grouped checklist identity, normalized counts, draft rollback, formatting-preserving byte edits, fences, duplicate tasks, reordered headings, parser warnings and pure reconciliation. Mock time, storage, provider output, clarification, citations, search errors, budgets and cancellation.
- **Integration.** Use isolated PostgreSQL fixtures with two owners and the actual Nest guard, pipes and filter. Exercise all allowed and denied operations, failed child inserts, repeated requests and stale revisions. Inject failures before and after file close, DB commit and acknowledgment. Verify exact resulting bytes, identity, totals and metadata after retry.
- **Playwright.** Keep the public smoke test and cover session recovery, keyboard navigation, manual and template creation, board edits, drag and reload, connection preview, permissions, explicit sync, filtering, direct card URLs, AI creation and refinement. Include hosted denial, accessible status announcements, small screens and reduced motion. Keep provider calls mocked.
- **Release.** Require the PRD §15 workflows and measured checks to pass before marking Version 1 complete. Rehearse migration and recovery on disposable data. Verify the actual hosted origins, client/server auth, disabled local operations and stream behavior separately.

## Decisions for the owner

1. Confirm supported local browsers, storage of mapped project content in Neon and the fallback when safe external-editor coordination cannot be demonstrated. Recommend read-only access in unsupported environments.
2. Schedule the production switch only after verifying hosted previews, the live account link and the rollback plan.
3. Set an initial AI spend ceiling and clarify whether prompt-derived public search is permitted by default. Keep research off until configured.
4. Identify independently deployed examples or teaching material to preserve before approving removals.

**First implementation recommendation.** Start with [workspace ownership](Roadmap.md#current-focus). Protect the existing data boundary before introducing new ways to create and mutate board trees.
