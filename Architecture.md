# Trellix architecture

[Product requirements](PRD.md) · [Development roadmap](Roadmap.md) · [Setup and checks](AGENTS.md)

## Scope and evidence

**MVP 1 decision.** Use the existing Kanban UI, Next.js, NestJS and Neon. The browser reads one Markdown file on request. The server saves the board and protects its mapped content. All sync runs from Markdown to Trellix. No file writer, background service or AI call is needed.

The original audit used `0bd3bc1` on `codex/update-trellix-prd`. Later sections record experiments and proposed changes. Use [PRD §15](PRD.md#15-version-1-success-criteria) for release scope and [Current Focus](Roadmap.md#current-focus) for progress. Local checks cover preview, standalone import, connected creation, editing protections, one-way sync, saved progress and current focus.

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
3. Ownership stays on `User.id`. An existing email blocks automatic provisioning. The [workspace shell](apps/app/app/%28workspace%29/layout.tsx) shows an access conflict on HTTP 409. Only the operator can associate a pre-existing owner with a new identity during the [one-time migration](apps/api/docs/better-auth.md#keep-an-existing-workspace). This avoids a second login provider and a public transfer endpoint.
4. The [workspace controller](apps/api/src/workspaces/workspaces.controller.ts) protects every operation. The collection includes the owner’s workspaces and boards. `/mine` supplies lightweight summaries. Detail supports an ID or short link. Writes and deletes use IDs. All enforce the owner in the service. Missing credentials return 401 and foreign workspace IDs return 404. Board creation checks the destination owner.
5. [Account deletion](apps/app/app/api/account/route.ts) calls Nest. The managed identity, its sessions and the local user with dependent records are deleted in a single database transaction. There is no Clerk webhook receiver.

**Signup and recovery.** Password signup starts a session immediately. Disable mandatory verification and automatic sign-in and signup verification messages in Neon. The browser still checks email syntax. A supplied address is a contact field, never proof of ownership. The JWT subject selects the identity. The [account endpoint](apps/app/app/api/account/route.ts) only accepts same-origin deletion. Prisma ignores the historical provider ID, which remains stored to preserve data. Password reset still requires an inbox code and revokes managed sessions. An already minted JWT can outlive that revocation.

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
4. [syncBoardCard](apps/app/queries/board-detail-query.ts) finds every cached board containing the saved card ID. It cancels stale reads, applies confirmed changes to the UUID and short-link entries, then invalidates those entries. Dialog saves also call `router.refresh()` to renew server props. A failed refetch leaves the confirmed data visible.
5. [The drag hook](apps/app/app/%28workspace%29/b/_components/BoardList/use-board-lists-drag.ts) synchronizes local order, title and completion maps when its board fingerprint changes. [The card data hook](apps/app/app/%28workspace%29/b/_components/BoardList/use-board-lists-card-data.ts) derives badges, covers and navigation from the query's lists.

Inspect the request result, active query key, server props and local maps independently when diagnosing a stale view. Updates propagate through requests and refetching. The board has no live subscription transport.

## Operations spanning multiple changes

| Operation | Persistence and failure boundary |
| --- | --- |
| Collapse a list | The [column](apps/app/app/%28workspace%29/b/_components/BoardList/board-column.tsx) stores a browser preference keyed by list ID. If local storage is unavailable, it uses component state alone. A collapsed list can be reordered. Expand it before dropping cards into it. |
| Drag a card | The drag hook restores its snapshot on cancellation. [Position calculation](apps/app/lib/board/card-list-pos.ts) chooses a single-card PATCH or a full reorder. [The mutation](apps/app/queries/use-move-card.ts) snapshots the cache and rolls back on failure. Dense cross-list moves send both orders in one request. |
| Copy a card | [CopyCardPopover](apps/app/app/%28workspace%29/b/_components/CopyCardPopover/copy-card-popover.tsx) sends one [shared card input](packages/schemas/src/card/create-card.schema.ts). Prisma creates the card and selected checklist tree together with fresh IDs. |
| Save a cover or attachment | [Cover upload](apps/app/queries/use-upload-card-cover.ts) receives a Cloudinary URL before a separate card PATCH. File attachments upload through Nest and store metadata on the card. Link attachments store a normalized URL. A database failure after upload can leave an unreferenced asset. |
| Edit checklist items | [CardBackChecklist](apps/app/app/%28workspace%29/c/_components/CardBackChecklist/card-back-checklist.tsx) saves groups and items through [the owner-scoped API](apps/api/src/checklists). It matches by ID, displays pending toggles and updates the board badge from confirmed groups. A rejection restores the previous state. |

## Current API contracts

Paths below are relative to `/api` on Nest. Next.js serves health, auth and account routes on the frontend origin. The original API audit used source inspection. Roadmap 1.4 records subsequent tests on isolated data.

| Resource | Existing contract | Consequence |
| --- | --- | --- |
| [Workspaces](apps/api/src/workspaces/workspaces.controller.ts) | All six routes require the authenticated owner. The collection includes boards and `/mine` returns summaries. | Both server and browser requests enforce the same ownership checks. |
| [Boards](apps/api/src/boards/boards.controller.ts) | `GET /board-templates` returns summaries. `POST /boards` accepts a name, workspace and optional template ID or background fields. GET accepts short link or ID. PATCH and DELETE expect the primary ID. | [Browser validation](apps/app/lib/api/boards/create-board-client.ts) sends a parsed union. Creation on Nest uses both a [DTO](apps/api/src/boards/dto/create-board.dto.ts) and [local schema](apps/api/src/boards/schemas/create-board.schema.ts). [PATCH mapping](apps/api/src/boards/dto/update-board-dto-to-prisma.ts) returns scalars that the client merges into detail. |
| [Lists](apps/api/src/lists) and [cards](apps/api/src/cards) | GET and POST under `/boards/:id/lists` or `/lists/:id/cards`. Individual resources support GET, PATCH and DELETE. | `PATCH /lists/:id/cards/positions` accepts the target `cardIds` and optional `source` containing its list ID and remaining card IDs. A serializable transaction checks all active members, same-board ownership and exactly one transfer when a source is supplied. |
| [Checklists](apps/api/src/checklists) | GET and POST under `/cards/:id/checklists` and `/checklists/:id/items`. GET, PATCH and DELETE at `/checklists/:id` and `/checklist-items/:id`. | These nested collections use primary IDs. [Item PATCH](apps/api/src/checklists/dto/update-check-item.dto.ts) accepts name, position and completion. A connected board needs stricter rules. |
| [Comments](apps/api/src/comments), [files and links](apps/api/src/cards/cards.controller.ts) | Comments belong to cards and have individual read, update and delete routes. POST file or link at `/cards/:id/attachments` or its `/link` child. [Image upload](apps/api/src/uploads/uploads.controller.ts) is separate. | File limit 25 MiB, image limit 5 MiB. Comment author and uploader come from the session. Verify account access before external storage operations. |

The global validation pipe rejects extra DTO fields. [The Zod pipe](apps/api/src/common/pipes/zod-validation.pipe.ts) returns parsed data, which can omit unknown fields. [The active exception filter](apps/api/src/all-exceptions.filter.ts) wraps HTTP errors under `response`, maps Prisma validation failures to 422 and defaults other uncaught errors to 500. A missing record from `findFirstOrThrow` can therefore miss the card loader's expected 404. Test the HTTP boundary with the actual pipes and filter.

## Capability audit

**Verified** means a named check below exercised that behavior. **Implemented** means a code path exists but its complete user flow was not exercised. **Partial** identifies a concrete missing step. **Missing** means no product path was found. Risks inferred from source need regression tests before claiming reproduction.

| Area | Finding and evidence |
| --- | --- |
| Authentication and ownership | **Implemented and tested locally.** [Provisioning](apps/api/src/users/users.service.ts) locks the managed identity before creating a user and workspace. Two-owner tests covered denied reads, writes and deletion. Protected previews have been exercised. Production cutover and owner verification are recorded in [Roadmap 1.4](Roadmap.md#14--switch-from-clerk-to-better-auth). |
| Workspace and board management | **Verified.** Header, tile and empty state show the workspace destination and allow a different selection. Server fetch errors are distinct from empty results. Search, starring and workspace navigation were exercised in Chromium. |
| Lists, cards and ordering | **Verified.** [Service tests](apps/api/src/cards/cards.service.spec.ts) cover duplicate, foreign and missing IDs. Browser and local database checks cover cancellation, failed saves, tight positions and reload. |
| Completion and archive | **Verified.** Active reads, badge inputs and drag targets exclude closed lists and cards. [Archived items](apps/app/app/%28workspace%29/b/_components/BoardMenuPopover/archived-items.tsx) loads `GET /boards/:id/archive` on demand. Restore a closed list before restoring an individually archived child. Completion is independent. |
| Multiple checklists | **Verified.** Both detail reads preserve group and item order. The dialog saves ordinary checklist edits and the board aggregates item totals across groups. See [Phase 2 evidence](Roadmap.md#24--card-context-and-recovery). |
| Descriptions, comments, attachments, covers and dates | **Verified with fixtures.** [CardRichText](apps/app/app/%28workspace%29/c/_components/card-rich-text.tsx) uses DOMPurify with an allowlist of formatting and HTTP(S) links. File links validate protocols before rendering. Upload failures refresh the attachment list. Cloudinary was simulated. Attachment editing and removal remain incomplete. |
| Labels, assignees and appearance | **Partial.** Relations exist. [Quick add](apps/app/app/%28workspace%29/c/_components/CardBackQuickAdd/card-back-quickadd.tsx) does not provide full management. Verify allowed assignees and narrow exposed relation fields. Background selection works at creation in source. [Change background](apps/app/app/%28workspace%29/b/_components/BoardMenuPopover/change-background-menu-button.tsx) has no action. |
| Markdown boards | **Partial.** [4.2.2](Roadmap.md#42--parse-and-preview) verified local paste, file preview and editable copies on disposable data. Connected boards, manual sync, saved progress and current focus passed on disposable data. See [AI-assisted creation](#ai-assisted-creation) for the separate personal workflow. |
| Product polish | **Debt.** The root README still introduces next-forge. [The wordmark](apps/app/app/%28marketing%29/_components/brand-wordmark.tsx) defaults to Trellnode. Separate copy cleanup from renaming internal symbols. |

## Baseline and modernization

### Database and hosting

The local API connection hostname matches Neon. [Prisma configuration](apps/api/prisma.config.ts) and the runtime pool both consume `DATABASE_URL`. No provider migration is warranted. This establishes the local target only. The original audit did not inspect database contents, production settings or deployed endpoints. The subsequent migration rehearsal used an isolated branch. [The database notes](apps/api/README.md) describe the migration gap.

The [first eight migrations](apps/api/prisma/migrations) create only User, Board, List, Card and Attachment. The two later roadmap migrations require the existing product schema. The identity migration adds a unique nullable auth UUID and makes the legacy ID optional. The initial board uses `ownerId`. Current Prisma uses `userId` and `workspaceId` and also expects Workspace, Label, Comment, Checklist, CheckItem and relationships. An empty-schema replay of all eight migrations on the isolated branch left six tables and twelve current foreign keys missing. This is a separate baseline gap from the additive identity upgrade. Before adding models, compare history, an empty disposable database and an authorized copy of an existing installation. Plan a backward-compatible baseline, backfills and rollback. Verify row counts, ownership and relations before switching reads. Keep production data out of this exercise.

The [Nest entry point](apps/api/src/main.ts) shares initialization between a local listener and a Vercel handler. [Nest packaging](apps/api/nest-cli.json) copies template JSON. The [Next configuration](apps/app/next.config.ts) transpiles workspace packages. [Storybook's Vercel file](apps/storybook/vercel.json) governs Storybook.

Both Vercel projects use `main` as their production branch. The [frontend](apps/app/vercel.json) and [API](apps/api/vercel.json) each set `git.deploymentEnabled.main` to `false` to pause automatic deployments from `main`. Other branches retain their preview behavior. The two projects deploy independently. Removing the rules can trigger production deployments on that same push, so verify release readiness for both projects first. Check host-specific origins, auth redirects, forwarded headers, CORS, pooled connection limits, function duration and stream buffering in staging. Local builds do not establish deployed behavior.

[Frontend configuration](apps/app/.env.example) requires both API origins, the Neon Auth URL and a private cookie secret. [API validation](apps/api/src/config/env.validation.ts) requires the same auth endpoint, its branch database, the frontend origin and storage credentials. Keep preview and production secrets separate. Follow the [migration guide](apps/api/docs/better-auth.md) for owner migration and rollback.

### What can be removed

The [workspace globs](pnpm-workspace.yaml), root [scripts](package.json), manifests and source imports inform these classifications. Removal remains proposed. No deletion or dependency upgrade is part of this audit.

| Classification | Evidence and minimum action |
| --- | --- |
| Keep for the product | `app` depends on `card-positioning`, `design-system`, `schemas` and `typescript-config`. The API needs `schemas` and the TS config. Positioning also uses schemas. The design system brings in observability. Preserve all five shared packages. Schemas export compiled files. |
| Keep for development | Storybook consumes the design system. Keep stories and public assets. Confirm publishing and regeneration before untracking static output. Apply the same caution to the API's generated Prisma client. |
| Candidate demo workspaces | No product imports found for `apps/performance-workshop`, `testing-lab`, `with-arcjet`, `with-optimization`, `with-seo` (package `with-jwt`) or `with-sse`. Five consume the design system. [Zone scripts](scripts/dev-zones.sh) still name Arcjet and optimization plus absent targets. Check Cursor guidance, independent deployments and training use before pruning. |
| Candidate template packages | Outside the product dependency tree are `ai`, `analytics`, `feature-flags`, `internationalization`, `next-config`, `notifications`, `prisma-neon`, `rate-limit`, `security`, `seo`, `storage` and `webhooks`. Feature flags accept user IDs through flag entities. Server-side webhook callers supply an authorized organization ID. Decide the AI SDK first. Verify aliases, tooling, owners and external consumers before removing any package. |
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

## MVP 1 architecture

The owner chooses **Use Markdown roadmap** from the existing Create menu. The [preview](apps/app/app/roadmap-file/roadmap-preview.tsx) stays in the browser. Only connected boards have roadmap-controlled content. Manual boards, templates and editable copies retain ordinary editing.

```mermaid
flowchart TD
    File[Selected Markdown file] --> Preview[Local preview]
    Paste[Pasted text] --> Preview
    Preview --> Copy[Confirm editable copy]
    Copy --> Ordinary[Ordinary board]
    Preview --> Connect[Confirm connected board with rereadable file]
    Connect --> Saved[Board and mappings in PostgreSQL]
    Saved --> Open[Existing board and card dialog]
    Open --> Sync[Owner clicks Sync Roadmap]
    File --> Sync
    Sync --> Check{Whole revision safe to apply?}
    Check -->|Yes| Saved
    Check -->|No| Keep[Keep last saved board and explain]
```

### Local startup (7.2)

From the intended checkout on macOS, use Node 24, pnpm 10.24.0 and `pnpm install --frozen-lockfile` on first setup. Configure [apps/api/.env](apps/api/.env.example) and [apps/app/.env.local](apps/app/.env.example) with the [required values](AGENTS.md#environment-and-connectivity). Confirm the database and matching auth branch **before signing in**. The first authenticated request can provision a workspace.

Run **`pnpm dev:trellix`**. The [launcher](scripts/dev-trellix.mjs) prints the checkout and starts only the Nest watcher and Next dev server. It uses the checked-in Prisma client. Regenerate it separately after schema changes. It never runs a migration. Ctrl+C stops both watchers.

- Nest uses `APP_ORIGIN=http://localhost:3005` and `PORT=3001` by default. The launcher reads these from the API environment file with shell overrides. It directs Next server and browser requests to the same API at `http://127.0.0.1:3001` for this run.
- For local Markdown, set `TRELLIX_LOCAL_ROADMAP_ORIGIN` to the exact app origin in **both** files. This binds Nest to loopback. Keep the separate [connection and sync trial](#connecting-a-roadmap-43) off until both migrations are present on disposable data. For personal use, confirm a separate persistent development branch and its own auth endpoint, verify both migrations there, then enable the trial in both workspaces. Leave both settings unset on hosts.
- Use free ports and a trusted sign-in origin. For example, `APP_ORIGIN=http://localhost:3025 PORT=3021 TRELLIX_LOCAL_ROADMAP_ORIGIN=http://localhost:3025 pnpm dev:trellix`. The launcher checks the Next localhost port and the API’s IPv4 loopback port before starting either service. A second Next dev server in the same checkout still shares its build directory and lock. Leave existing sessions alone. Use a separate working copy for isolated checks.
- Once both services are ready, check `http://127.0.0.1:3001/api/health` for `status: ok` and `http://localhost:3005/api/backend-health` for `ok: true`. Substitute the printed ports. Sign in on that app origin, open `/roadmap-file` and preview a copy without confirming a save. Health alone cannot confirm the database or permissions.

### Shared UI and persistence

The [creation menu](apps/app/app/%28workspace%29/w/_components/global-header/header-create-stacked-popover.tsx) is shared by the header, dashboard tile and empty state. It offers blank and template boards, local Markdown import and an AI planning prototype gated by API availability. The header resolves the route’s workspace or board before using the shell fallback.

The [template schema](apps/api/src/boards/templates/board-template.schema.ts) bounds text and ordered arrays through checklist items. The [board transaction](apps/api/src/boards/boards.service.ts) assigns IDs, short links and positions. It treats template descriptions as plain text. The browser sends a request UUID and reuses it for unchanged retries while the form is mounted. The server derives a board UUID from owner, workspace and request UUID. A unique-key conflict can return the saved board for that owner, workspace and name. This requires no schema change. A new submission can intentionally create another instance. Connected creation adds a source identity, revision and payload check.

| Board storage | Durable state and invariants |
| --- | --- |
| Ordinary boards | Keep existing rows editable by default. Resolve connected status from an optional one-to-one connection. Add a revision for conflicting content edits or compare a server-computed snapshot of affected rows inside a transaction. A board's timestamp alone cannot detect a child edit. |
| RoadmapConnection | One row per board with a workspace-scoped source UUID, filename, byte digest, request hash and optional focus number. Permission and the handle stay on the device. The nullable `syncedAt` records the last successful manual sync. |
| Roadmap mappings | Each mapping references exactly one list, card, checklist or item. The target stores position and content. Mappings retain the source line, number, deferred status, task depth and parent line for this revision. |

**Editing protections (4.4).** The [API](apps/api/src/boards/roadmap-connection.ts) checks the saved board connection on board and card reads, including direct links. A connected board gets all its lists and cards from the roadmap. The same rule covers empty checklists, deferred tasks and new items. Nest limits structural writes to ordinary boards owned by the caller. This covers membership, ordering, edits, completion, moves, archiving and deletion. Workspace and account deletion lock the parent and reject cascades that would remove a connected board.

The board header and card detail show **Read-only**. Tasks can expand and collapse. The owner can rename the board, change its background and card covers, add comments and attach files or links. A cover update combined with a protected edit fails as a whole. Ordinary boards and editable copies keep their existing editing and drag controls.

Use backward-compatible migrations for the connection and mappings. Keep the pending phase 3 planning migration and any future file-write receipts outside MVP 1. Rehearse on isolated data before personal use.

After a successful mutation, update or invalidate the active board cache, refresh server-rendered card props and reconcile local maps. Cover UUID and short-link aliases. Refresh server summaries when a board is created or renamed. Keep drafts and the last confirmed values on recoverable failures.

## Markdown synchronization

### Choosing the local file boundary

**MVP 1 decision.** Use manual sync with one browser-selected file on an explicitly enabled local deployment. Keep the original Markdown in the repository. Store the structured board, mappings and revision fingerprint in Neon. This matches the existing browser UI and avoids an API accepting arbitrary paths. Both Next and Nest must enforce local mode. Disable file operations by default, bind local services to loopback with explicit origins and reject hosted sync calls even when a client fabricates capabilities. Never expose the user's filesystem to a hosted server. Ordinary board creation and authorized reads of saved boards remain available on hosted deployments.

| Alternative | Advantages | Limits and decision |
| --- | --- | --- |
| Browser File System Access | User selects one file. [The picker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker) requires a secure context and has limited browser support. [Permission requests](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemHandle/requestPermission) require user activation. | Selected for MVP 1 on supported local browsers. Probe capabilities and reauthorize on user action. A handle and a hash cannot guarantee exclusion of an external editor. MVP 1 uses read permission only. |
| Local NestJS | For MVP 2, a local NestJS watcher will detect changes to an explicitly authorized file and reuse the one-way sync logic. | Requires a trustworthy local grant mechanism, loopback isolation, owner-bound opaque handles, path and symlink checks and serialization. [Node file operations](https://nodejs.org/docs/latest-v24.x/api/fs.html) need explicit coordination. Avoid accepting arbitrary client paths. The watcher needs its own local authorization. A browser handle does not grant Nest access to the file. |
| Local companion | Can bridge an established browser UI and native file permissions. | Adds installation, pairing, updates and another trust boundary. Defer absent a demonstrated need. |
| Desktop shell | Native picker, device-local grants and more control over recovery. | Adds packaging, signing and distribution. Revisit only if required guarantees cannot be delivered on the web. |

Local access still matters when the API uses Neon. Explain before confirmation that mapped content will be stored in the configured database. Keep paths, unrelated text and file handles local. Parse previews in the browser. Keep raw Markdown out of storage, logs, AI requests and hosted endpoints. Validate all submitted content and limits in the local API. Nest never receives a filesystem path to open.

#### File access experiment

**4.1 decision.** Use the browser's single-file picker for read-only access. The [development page](apps/app/app/roadmap-file/page.tsx) lets a signed-in user check one Markdown file. The [reader](apps/app/lib/roadmaps/local-roadmap.ts) accepts a single `.md` or `.markdown` file up to 1 MiB. The [component](apps/app/app/roadmap-file/roadmap-file.tsx) shows the name of the selected file. No file bytes, paths or handles go to the API or Neon. Feature 4.2 adds an in-memory preview. The save dialog discloses what the API will store and requires separate confirmation.

**Run locally.** Follow [local startup](#local-startup-72). Sign in before visiting `/roadmap-file`. Choose a file or paste Markdown and select **Preview board**. With a reusable picker, use **Open with refresh** (**Choose roadmap** in the connection trial). **Refresh preview** reads a fresh snapshot on demand. **Clear selection** drops the in-memory reference. Browser permissions can be revoked separately through the site's file access controls.

**Browser coverage.** Playwright served a synthetic page at `http://localhost:3005` without starting Next. Chrome 159 exposed the picker. Firefox 141 and WebKit 26 did not. These results describe the installed builds. The standard file input and pasted text work independently of the reusable picker. The local Nest option would need its own consent and renewal UI. A companion would need device pairing and revocation. A desktop app would need to renew native grants. None avoids the database disclosure or demonstrates safe external writes.

**Remembering a connection (4.3).** After the API commits, the [browser](apps/app/lib/roadmaps/roadmap-access.ts) stores a read-only file handle in IndexedDB under owner, workspace and board ID on the local app origin. Pasting, a one-time import and cancelling never store a handle. The API receives no handle or local path.

Opening a board reads the database only. Select the [filename in the header](apps/app/app/%28workspace%29/b/_components/BoardHeader/roadmap-file-access.tsx) to restore access if the browser lost permission, local storage was cleared or remembering the handle failed. Confirm the original file before storing the handle again. Restoring access leaves the board unchanged. Click **Sync Roadmap** separately to apply edits.

If a known handle points to another file, stop. Without the old handle, a name or digest cannot prove file identity. Explain any revision difference and require the owner's confirmation of the original source. Never create another board during recovery. Worktree switching and source labels are deferred.

**Native check.** In a Chrome Dev guest session on macOS, the isolated component read a 30-byte fixture through the native picker. Chrome listed view access. Removing access stopped the next read. After selecting again and renaming the file on disk, the old selection reported it missing. Explicitly selecting the new name restored access. Clearing the selection returned the empty state. A byte comparison matched the original fixture. This check used the component on a temporary loopback port without signing into the app. The [page tests](apps/app/__tests__/roadmap-file-page.test.tsx) cover the Next page separately. The [reader tests](apps/app/__tests__/local-roadmap.test.ts) cover failure modes and fresh snapshots.

**Write experiment.** Reproduce with `pnpm --filter app test:run __tests__/roadmap-write-race.test.ts __tests__/local-roadmap.test.ts`. The [race tests](apps/app/__tests__/roadmap-write-race.test.ts) stage a replacement in a temporary directory and force an independent save at each boundary. They model filesystem behavior without writing to a user-selected document.

| Editor saves | Observed result | Required action |
| --- | --- | --- |
| Before the final comparison | Original bytes differ. The external change survives. | Stop and request Sync. |
| Between comparison and replacement | Replacement drops the editor's notes. Read-back still matches the staged bytes. | Reject this write strategy. |
| After replacement but before read-back | The new bytes differ from the expected result. | Reconcile before publishing progress. |

Chrome rejected a second exclusive writable stream with `NoModificationAllowedError` in origin-private storage. That check only covers competing browser streams. It gives no evidence of exclusion against an independent editor on a user-selected file.

**Hosted boundary.** After authentication the Next page returns 404 unless the server is running in development outside Vercel with an explicit [loopback origin](apps/app/lib/roadmaps/local-origin.ts) and matching request host. The browser separately checks development mode, a secure top-level window and exact origin equality. Production compilation disables both entry points even with a local origin configured. There is no Nest file route. Future API endpoints must enforce their own deployment policy and owner checks.

**Deployment checks.** The existing Vercel frontend returned 404 for `/roadmap-file` with and without a local claim. The existing API returned 200 for health and 404 on the five candidate POST routes tested at the time with synthetic local capability flags. An isolated production-mode Nest instance also returned those statuses with a stubbed database. These observations cover the current deployments. This branch was built locally and was not deployed. Repeat the checks after deployment and whenever a route is added.

### Parsing and identity

**4.2 implementation.** The [parser](apps/app/lib/roadmaps/parse-roadmap.ts) decodes the authorized UTF-8 snapshot in the browser. It uses the locked versions of mdast and the GitHub task-list extension for Markdown structure and source positions. The [preview](apps/app/app/roadmap-file/roadmap-preview.tsx) renders the result with React. Opening or refreshing the preview never calls a roadmap API, creates records or serializes changes back to disk.

- A project H1 precedes numbered phase H2s. Each numbered H3 becomes a card under the phase where it appears. IDs stay strings and retain document order. A named H4 starts a checklist. Direct tasks go into a default checklist. Empty phases remain visible.
- A unique explicit focus highlights the matching card and shows its first unchecked task. The parser recognizes the Current Focus section and the bold focus line in PRD §10.3. A To Do Later H2 starts a separate section excluded from active progress.
- Invalid UTF-8 and documents missing the required structure produce errors. Duplicates stay visible with warnings. Every checkbox counts independently. Only nesting deeper than two levels triggers a nesting warning, once per affected checklist. Code blocks never contribute tasks. The preview supports inline code, emphasis and direct links. Only HTTP and HTTPS links are clickable. Relative paths display as text. Images use their alternative text and raw HTML is never executed.
- [Fixture tests](apps/app/__tests__/parse-roadmap.test.ts) read the live Trellix roadmap and the exact PRD §10.3 sample separately. The original audit measured 12 of 87 tasks complete. The expanded roadmap has more individual tasks. Tests count checked lines independently so routine progress changes do not invalidate the fixture.

**4.2.1 read-only Kanban preview.** The browser passes a single Markdown file or UTF-8 encoded paste to the same parser in strict mode. Both inputs have a 1 MiB limit. Structural errors show the offending line and expected format while leaving the last valid board in memory. The preview uses the design system dialog to show source checklists. It avoids the saved board's mutation hooks, drag handlers and database identifiers. One-time copies have no permission to reread later edits. Clear or reload to discard the preview. The Markdown stays in the browser and never goes to an AI service or database.

**4.2.2 standalone import.** Choose **Import board**, confirm the destination workspace and select **Create editable board**. The [browser](apps/app/lib/api/boards/import-roadmap-client.ts) sends only a request ID, workspace ID, board title and ordered lists with cards and checklists. The [local API](apps/api/src/boards/roadmap-import.controller.ts) requires development mode, the configured frontend origin, a loopback connection and an authenticated workspace owner. The two roadmap save endpoints share a 2 MiB JSON limit. Saving uses the ordered board transaction. Retries of the same preview in the same workspace reuse one request ID. A new preview can create a separate copy. The browser opens the ordinary board by short link.

**Deferred work in MVP 1.** The [shared projection](apps/app/lib/roadmaps/standalone-board.ts) adds a final To Do Later list only when there are deferred tasks. Each group becomes one card with its checklist. Deferred items stay outside active preview progress. Standalone imports store plain text, including link destinations. Checklist notes go in the card description and list notes go on the first card because ordinary lists and checklists have no description field. Task completion stays independent of card completion.

**MVP 1 release target.** Gate all Markdown entry points in Next.js and NestJS on local mode, including paste and one-time import. Serve saved boards through the usual owner-scoped board endpoints in both environments. Hosted views use the last saved state and retain connected editing restrictions. Version 2 may allow hosted one-time imports after a separate review.

**MVP 1 save modes.** A one-time import creates an ordinary board after workspace authorization and server validation. Reuse the ordered board transaction and retry protections without retaining a file handle, sync metadata or raw Markdown. A connected board instead requires a readable source and persists its mappings with the board. Connected boards protect roadmap content (4.4). Manual sync is available in the local trial (5.1). Preview alone writes nothing.

### Connecting a roadmap (4.3)

**Local trial only.** Use a disposable database with the existing board schema and the [connection migration](apps/api/prisma/migrations/20270102000000_roadmap_connection/migration.sql). The separate planning migration is unnecessary for this feature. Set `TRELLIX_ROADMAP_TRIAL=1` for both local processes alongside the matching `TRELLIX_LOCAL_ROADMAP_ORIGIN` settings above. The flag gates creation and manual sync. Saved connections remain protected with the trial disabled, including in hosted views. The [Prisma service](apps/api/src/prisma/prisma.service.ts) checks for the connection table and caches its presence so ordinary boards still work before migration.

1. Select **Create → Use Markdown roadmap → Choose roadmap** in a browser with the reusable file picker. After preview, select **Save board**. The [dialog](apps/app/app/roadmap-file/import-board-dialog.tsx) defaults to the project heading and lets the owner choose a workspace, change the name or save an editable copy. Paste and one-time selection offer only the editable copy.
2. A browser lock serializes confirmations for the same owner and workspace across tabs. Compare remembered handles using [isSameEntry](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemHandle/isSameEntry). A known file offers **Open board** or **Cancel**. Distinct files may have identical names and bytes. Recognition depends on this browser's stored handles.
3. Reread before creation and compare SHA-256 digests in the browser. If the file changed, refresh the preview, keep the name and workspace and require another confirmation. An invalid file leaves the previous preview visible with an error.
4. The [API](apps/api/src/boards/roadmap-connection.ts) validates the structured snapshot and hierarchy. The [board service](apps/api/src/boards/boards.service.ts) verifies ownership and saves the ordered board, connection and mappings in one transaction. A unique workspace and source UUID prevent duplicate commits for the same source identity. A separate request UUID and payload hash allow an unchanged retry after a lost response. A changed payload under the same request ID returns 409.
5. The [shared checklist view](apps/app/components/roadmap-tasks.tsx) shows collapsible subtasks in preview and on the saved card. Deeper rows display at the second level in source order. Collapsing a parent never affects completion.

To run the [connection database tests](apps/api/src/boards/roadmap-connection.spec.ts), set `ROADMAP_TEST_DATABASE_URL` to a migrated disposable PostgreSQL database named `roadmap_test` on localhost and run `pnpm --filter api test roadmap-connection.spec.ts`. Without that variable the database cases skip.

### Local API and recovery

The [import and connection controller](apps/api/src/boards/roadmap-import.controller.ts) requires loopback, development mode, a matching configured origin, authenticated ownership and bounded validated input. Manual sync uses the same guards as creation.

| Local operation | Responsibility |
| --- | --- |
| `POST /api/roadmaps/import` (existing) | Save an ordinary editable copy without any link to the source. |
| `POST /api/roadmaps/connect` (local trial) | Validate the confirmed snapshot, workspace, source identity and request ID. Save once in the ordered board transaction. |
| `POST /api/roadmaps/:id/sync` (local trial) | Compare the new snapshot with the last accepted mappings and revision. Apply only a complete, unambiguous update. Return a short summary and last successful sync time. |

**Manual sync (5.1).** Apply the [sync migration](apps/api/prisma/migrations/20270103000000_roadmap_sync/migration.sql) after the connection migration on the disposable database. Existing boards remain readable and protected before this step. Use the same local settings as [connection](#connecting-a-roadmap-43).

Click **Sync Roadmap** in the board header. The [browser](apps/app/lib/roadmaps/sync-roadmap.ts) reads the confirmed handle, parses the file and rechecks the bytes immediately before sending the structured snapshot. The API receives the filename, digest, saved revision and last sync time with the snapshot. It receives no path, file handle or raw Markdown. A later editor save belongs to the next manual sync.

**Matching.** Use unique phase and feature numbers across the board. Deferred cards match by group title. [Match checklists](apps/api/src/boards/roadmap-match.ts) within their feature and tasks within the matched checklist and parent, ignoring checkbox state. Line numbers link children to parents only within a single revision. For unnumbered siblings, accept exact names first, then unique changes in case or words added to or removed from either end. Stop on ambiguous wording or unmatched entries. The owner can restore the previous wording and retry.

**All or nothing.** The [API transaction](apps/api/src/boards/roadmap-sync.ts) checks ownership and compares the saved revision and timestamp again at write time. Apply content, positions, mappings, explicit focus and sync time together. Keep existing record IDs, comments, attachments, board name and appearance. An unchanged revision only refreshes the last successful sync time. Invalidate the board’s cached views and refresh the route after success.

**Failure.** Stop on missing or malformed input, suspected truncation, removals, uncertain matches or a conflicting revision. Report the affected item or access problem, keep the last successful snapshot and offer retry. A database failure must roll back every change. An intentional removal therefore blocks even unrelated additions until the file is corrected. This avoids deleting metadata or requiring a comparison and conflict-resolution interface in MVP 1.

### Progress and editing rules

**Saved progress (6.1).** The [board detail query](apps/api/src/boards/boards.service.ts) excludes closed lists and cards. It returns each list’s deferred flag and each feature’s number from the saved mappings. The [board calculation](apps/app/lib/board/checklist-progress.ts) sums the flat checklist rows once per card, then adds those counts for each active phase and the board. Collapsing a parent only hides its children. The board and preview share the [progress bar](apps/app/components/roadmap-progress.tsx). Only a nonempty set of fully checked tasks earns 100%. Empty cards and taskless boards show “No tasks”.

**Saved focus (6.2).** The same calculation matches the explicit saved number against active features. Only one match supplies a card ID, title and optional first unchecked task. The API orders checklists and their flat rows by position, so scanning that card in order includes nested tasks even under a checked parent. Completion can change the excerpt but never selects a different card.

The [summary button](apps/app/app/%28workspace%29/b/_components/BoardList/board-list.tsx) focuses the existing card title and scrolls the card into view. Enter opens the usual card dialog. The board and preview share the [focus label and excerpt](apps/app/components/roadmap-focus.tsx). Both progress and focus come from the last successful board read without file access, stored counters or extra requests. Ordinary boards and editable copies keep their checklist badge and separate completion control. Filters remain deferred.

## Deferred synchronization research

**5.2 — Removals.** A later review flow could show proposed changes, archive confirmed removals and restore returning records by stable ID. Preserve comments and attachments. Recheck both revisions before acting on a review. The MVP never archives on sync.

**5.3–5.4 — File writes.** The [file experiment](#file-access-experiment) lost an intervening save despite successful read-back. Browser [exclusive writable access](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable) cannot by itself exclude an editor. Require proven conditional replacement on disposable files before considering write permission. A future writer would need revision-specific byte offsets, preservation of BOM, line endings, Unicode, comments and unrelated bytes, and an idempotent receipt to recover interrupted writes. Never assume atomicity across a file and PostgreSQL.

**MVP 2 — Monitoring.** A local Nest watcher would need separate permission for one file. Browser handles stay local to the browser. Reuse the one-way sync checks if monitoring is approved later.

## AI-assisted creation

**Personal board creation (3.3 and 3.5).** The [dialog](apps/app/app/%28workspace%29/_components/planning/planning-dialog.tsx) sends a brief, workspace ID and request ID to the authenticated `POST /api/planning/runs` endpoint with action `create`. The [service](apps/api/src/planning/planning.service.ts) checks workspace ownership and limits this path to the configured `PLANNING_UNMETERED_OWNER_ID`. The [agent](apps/api/src/agents/board-planner/agent.ts) uses [instructions](apps/api/src/agents/board-planner/prompt.md) to decide whether a missing detail would materially change the board. It can return a validated plan directly or ask one or two questions together.

A questions result ends the request before any board write. The dialog submits the same brief and request ID with one or two question and answer pairs. The API treats the pairs as bounded, untrusted user input. Only a plan is allowed on this run. Trellix keeps pending questions in the dialog, so reloading discards them. This avoids planning tables and a transaction while waiting for a person. Software guidance is available through one read-only tool. Web research stays off in personal creation.

**Progress (3.5).** The same authenticated POST streams newline-delimited JSON. Nest translates agent tool calls and the start of a plan into allowlisted activities, then reports validation, optional photo searches and saving. The [waiting overlay](apps/app/app/%28workspace%29/_components/planning/planning-progress.tsx) receives no partial plan, tool output or private reasoning. Closing aborts the fetch. A completed save survives a disconnect.

Nest validates the complete draft, rechecks ownership and inserts the board, lists, cards and checklists together using the ordinary board transaction helper. The client opens the saved short link. A retry with the same workspace, owner and request ID returns the saved board. Editing the brief creates a new request ID. The server stores no prompt and cannot compare changed text on a reused ID. One in-flight creation per owner is enforced per API process. The database primary key prevents duplicate boards across processes, though simultaneous requests to different processes may incur separate provider calls.

**Board chat (3.6).** The creation response hands the browser an expiry and a revision of the saved board. The [panel](apps/app/app/%28workspace%29/_components/planning/refinement-panel.tsx) consumes this once on the short-link route. Personal requests use the same endpoint with `personal: true`. For `refine`, Nest checks ownership and revision and sends the current board snapshot and new instruction to the [edit planner](apps/api/src/planning/planner.ts) with `store: false`. Creation keeps its existing `store: true` setting. The browser displays a summary of validated operations. Applying a matching proposal rechecks the snapshot and writes in a serializable transaction. The client refreshes both board keys. Discarding sends no write.

[Personal sessions](apps/api/src/planning/personal-edits.ts) keep identifiers, expiry, revision and proposal digests in one Nest process for up to 30 minutes. This avoids a migration for the local flow. A process restart loses the editing session and multiple instances would need shared state. Chat history lives only in the open panel. Finishing clears the session. Saved boards remain editable independently.

**Automatic backgrounds (3.7).** The [agent](apps/api/src/agents/board-planner/prompt.md) writes a visual search phrase with the final plan or returns `null` to skip the photo. Only validated photo search phrases go to Unsplash. Nest checks the length (2–60 characters) and accepts up to six words using English letters, spaces and hyphens. A rejected phrase leaves the board intact. These checks block URLs, email addresses and digits. The prompt tells the agent to omit private details because format checks alone cannot identify sensitive names. For personal creation, [Nest](apps/api/src/unsplash/background.ts) uses only its private `UNSPLASH_ACCESS_KEY` to search once for the background before the transaction. It accepts the first valid landscape from three results, keeps the CDN URL and appends the photographer’s public handle and name in a URL fragment. The fragment stays with `backgroundImage` across edits and reloads without reaching the CDN. The [credit](apps/app/app/%28workspace%29/_components/unsplash-credit.tsx) links to the photographer and Unsplash. Nest calls the validated download location only after commit, following the [Unsplash API guidelines](https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines). Search has a 2.5-second timeout and falls back to blue. A failed tracking request cannot undo a save.

**Card covers (3.8).** The [creation schema](apps/api/src/agents/board-planner/schema.ts) gives each card a nullable `coverSearch`. The same agent response selects the cards and search phrases. [Photo selection](apps/api/src/unsplash/background.ts) searches up to three distinct card phrases in parallel with the optional background. It considers the background first, skips repeated IDs and image paths and prefers the small CDN URL for cards. A missing or failed search leaves that card plain. Card object identity keeps duplicate titles distinct. Only the chosen URL with its credit fragment enters `coverImage` in the existing board transaction. Nest notifies Unsplash for each saved photo after commit. A replay returns the board before any provider requests.

The [cover component](apps/app/app/%28workspace%29/_components/unsplash-card-cover.tsx) hotlinks the image and shows linked credit in both card views. Failed images disappear. Chat edits and manual creation retain their existing schemas and perform no photo searches.

This path requires no new database tables. Metered planning still depends on the planning migration. Markdown boards have no AI dependency.

### JSON preview and the agent loop

Each agent has a folder under [agents](apps/api/src/agents). For the board planner, [agent.ts](apps/api/src/agents/board-planner/agent.ts) configures the model and tools, [prompt.md](apps/api/src/agents/board-planner/prompt.md) defines when to ask questions, and [schema.ts](apps/api/src/agents/board-planner/schema.ts) validates briefs, replies and generated boards. The [planning API](apps/api/src/planning/planning.schema.ts) reuses those schemas for its request and edit contracts. Nest copies the Markdown files alongside the compiled agent.

Personal board creation and the [CLI](apps/api/src/planning/preview-cli.ts) share the [OpenAI Agents SDK for TypeScript](https://developers.openai.com/api/docs/guides/agents/sdk) planner with `gpt-6.2-sol` and medium reasoning. The CLI stops at validated JSON and never saves a board.

```mermaid
flowchart TD
    Brief[Project brief] --> Planner{Planner chooses an action}
    Planner -->|Software guidance needed| Tool[Read methodology.md once]
    Tool -->|SDK returns the text on the next turn| Planner
    Planner -->|Missing decision changes scope| Questions[Validate questions JSON and stop]
    Questions --> Review[Human reviews and answers]
    Review -->|Explicit new run with brief and answers| Resume[Planner can consult the guide]
    Resume --> Draft[Validate plan JSON]
    Planner -->|Enough context| Draft
    Draft --> Stop[CLI displays JSON]
    Draft --> Save[API validates access and saves the board]
```

**Who controls each step?** Trellix supplies instructions, the allowed tools and the output schema. The model decides whether the project is software, whether a question would change scope, which questions to ask and what work belongs on the board. The SDK runs the selected tool and passes its result back to the model. A tool call and its follow-up are two model turns within one run. A question ends that run. The next run receives the brief and the question and answer pairs, with only a plan allowed as final output. It needs no stored conversation.

**Boundaries.** The only tool accepts no path and reads the bundled [methodology](apps/api/src/agents/board-planner/methodology.md). A second read fails. A run allows at most three model turns, 6,000 output tokens per turn and 90 seconds. The board agent and its CLI preview send `store: true` so the API key's project can inspect prompts, answers, tool results and generated plans in [OpenAI response logs](https://platform.openai.com/logs/responses). SDK tracing stays disabled. In the CLI, standard output contains the validated JSON. Standard error reports the action and token counts for each turn. Keep personal details out of briefs and shell history.

**Inspect locally.** In the API debugger, stop at `runner.run` in [agent.ts](apps/api/src/agents/board-planner/agent.ts) to inspect the brief, answers and instructions. After `await run.completed`, inspect `run.finalOutput` for the returned questions or board. Keep credentials, request headers and private prompts out of logs. Browser DevTools shows the Trellix request and events. The server makes the OpenAI calls.

**Practice offline.** Run `pnpm --filter api test board-planner/agent.spec.ts` from the repository root. In the [scripted scenarios](apps/api/src/agents/board-planner/agent.spec.ts), compare the software and travel cases. Find where the first tool result appears in the second model request. The script supplies the model choices so you can inspect the SDK loop without spending API credits.

**Test card covers offline (3.8).** Run `pnpm test:ai-covers` from the repository root. If Chromium is missing, run `pnpm --filter app exec playwright install chromium` once. After the API and component tests, [Playwright](apps/app/e2e/ai-covers/covers.check.ts) starts an isolated Next app on port 3158. It loads the production planning dialog, board list and card cover with simulated API responses and a local photo. No account, database or API keys are required. Reloads check the in-memory board. Database persistence is covered separately by the [PostgreSQL tests](apps/api/src/planning/planning.integration.spec.ts).

**Preview live card choices (optional).** `pnpm check:ai-covers:live` sends the fixed Paris family weekend brief to OpenAI with `store: true` and can incur charges for up to three model turns. It uses the API workspace's OpenAI and Unsplash keys, makes up to four Unsplash searches and saves no board or download events. The [report](apps/api/src/planning/cover-check.ts) lists each card, search phrase and photo URL. The command exits with an error for clarification, a missing background, unavailable or duplicate selections, or a plan without both one to three covers and at least one plain card. These expectations apply to this example only. Review the linked photos to judge relevance.

**Try a live brief.** Each invocation with `--live` can incur OpenAI charges. Use the API workspace's ignored environment file. There is no need to start either server. The shell redirects below keep local results under the ignored `out/` directory.

```sh
mkdir -p out/planning
pnpm --filter api --silent plan:preview --live 'Build a personal finance app' \
  > out/planning/finance.json 2> out/planning/finance-turns.json
```

**Historical observation before the two-question limit.** On the finance brief, Sol requested the methodology, then returned three questions about the first user outcome, transaction entry and platform. The instructions say to consult the guide for software. The specific questions came from Sol. An answer such as “manual entry” should produce a different MVP from “bank sync”. Compare that difference before changing the methodology.

**After human review.** For a questions result, supply one quoted answer per question in order. Replace the two examples below with the actual answers. For a single question, pass only one answer. Keep the original brief unchanged. If the result already contains a plan, stop and review it.

```sh
pnpm --filter api --silent plan:preview --live 'Build a personal finance app' \
  'First answer' 'Second answer' \
  < out/planning/finance.json > out/planning/finance-plan.json
```

**Possible experiment, deferred.** First see what one planner misses. If plans repeatedly omit important checks, a reviewer called as a tool could return findings to the planner, which would revise the draft and retain responsibility for the answer. A handoff transfers responsibility for the next decision and reply to another agent. Consider it only if a specialist needs to own a distinct workflow. Neither path runs in this preview.

### Proposed application integration after review

The existing `packages/ai` wrapper exports a different SDK. The [Nest prototype](apps/api/src/planning/planner.ts) uses application-controlled steps with `gpt-5.4-mini`. Its [run endpoint](apps/api/src/planning/planning.controller.ts) can persist a board when enabled and requires the planning tables. The following design describes the earlier session-based proposal. The personal agent flow above uses the same endpoint without that session model.

1. **Start.** A full-screen, dismissible flow offers a greeting, editable examples and multiline input. `POST /api/planning/runs` accepts workspace ID, prompt and idempotency key. Authenticate, check ownership, size and budget, then bind a short-lived run to the owner. Keep user input on recoverable failures.
2. **Clarify.** A discriminated decision either proceeds or asks one round of up to two contextual questions. Support choices, free text and Decide for me. `POST /api/planning/runs/:id/answers` validates the outstanding question IDs and resumes once. Never hold a transaction or open HTTP request while awaiting the user.
3. **Plan.** Load a versioned, server-controlled methodology Markdown file only for software projects, separate from AGENTS.md and private roadmaps. Prefer phases, features, ordered tasks and verification. Let other projects use natural categories. Offer web search only for current or externally verifiable information. Disable it for sufficient prompts. Treat research as data, strip private context from search inputs and retain provider-backed [clickable inline citations](https://developers.openai.com/api/docs/guides/tools-web-search/) on relevant content.
4. **Stream.** Read a streaming response to each authenticated POST with browser fetch. Forward allowlisted status events such as clarification required, actual search started, organizing and saving. Never forward model reasoning or raw tool data. Wait for stream completion and validated final output before writing. Emit a terminal failure or a committed board key. `GET /api/planning/runs/:id` recovers a lost response. If a host buffers streams, use a bounded normal request with truthful pending status and test the host timeout before adding workers.
5. **Validate and persist.** Require a strict schema for title, ordered lists, cards, descriptions, checklists and items. Limit text and counts, reject unknown fields and unsafe URLs, verify citation references and separate optional fields from supported storage. Board description has no current column. Assign a default background color. Recheck access and commit the complete tree and run result atomically. Retry with the same key returns the original board. A different payload with that key conflicts. No partial board on refusal, timeout or invalid output.
6. **Refine.** Navigate directly to the saved board. A temporary panel submits an instruction, expected revision and request ID to `POST /api/planning/runs/:id/refinements`. Validate typed edit operations against current IDs on that generated board only. Reject stale or ambiguous targets, protect unrelated content and ask for confirmation before destructive changes. Apply the whole edit in a transaction. Failure retains the previous successful version. Finish, dismissal or expiry ends the refinement session and retains the editable board.

**Cost and privacy.** The owner previously selected no daily application spending cap for their own account. Keep search off for the preview and review public search inputs before enabling research. Keep provider credentials in Nest. Enforce configurable per-owner quotas, concurrency, timeouts, input and output limits, run turns, search allowance and a total cost ceiling. Reserve budget before provider calls and reconcile actual usage. Verify provider-side search caps separately from agent turn limits. Disable search when a hard limit cannot be enforced. Disable [SDK tracing](https://openai.github.io/openai-agents-js/guides/tracing/) until reviewed. Record only operational counts, timing, outcomes and opaque IDs. No private roadmap, secrets or unrelated board contents should reach an AI request. Keep live evaluations opt-in with a separate budget.

## Test and release strategy

- **Vitest.** Use the [frontend suite](apps/app/vitest.config.ts) and [API specs](apps/api/vitest.config.ts) for parsing, two-level display, independent checkbox counts, matching, retries, lost permissions and rollback.
- **Integration.** Use isolated PostgreSQL fixtures and two owners. Cover direct and nested authorization, duplicate confirmations, changed content on retry, failed child inserts, stale revisions and preservation of metadata. Confirm files stay byte-for-byte unchanged.
- **Playwright.** Exercise ordinary creation, editing and dragging, paste, file preview, editable import, connection, external edits, explicit sync, progress and reload. Verify keyboard use, focus, status announcements and small screens.
- **Release.** Follow [PRD §15](PRD.md#15-version-1-success-criteria). Verify local startup, both builds, types, tests and lint. Rehearse migration and rollback on disposable data. Record hosted access and local-operation denials separately. Preserve existing sign-in and recovery checks.

### Running the local regression suite (7.1)

From the repository root, run `pnpm --filter app test:run` and `bash apps/app/e2e/roadmap-trial.sh`. Use Node 24, the pinned pnpm, installed dependencies, compiled schemas, Playwright Chromium, curl, OpenSSL 3 and PostgreSQL tools on PATH. Run as a regular user so `initdb` can create a temporary cluster.

The [trial script](apps/app/e2e/roadmap-trial.sh) creates a fresh loopback database from the current Prisma schema and enables the [database cases](apps/api/src/boards/roadmap-connection.spec.ts) in the API suite. It starts Nest and Next on separate ports with temporary output under `out/`. A [local test issuer](apps/api/scripts/roadmap-test-auth.mjs) supplies signed tokens for two disposable identities. Nest still verifies tokens and resolves ownership. The script stops its services and removes the temporary directories on exit.

The [Chromium scenarios](apps/app/e2e/roadmap.spec.ts) use the PRD §10.3 sample. A second tab edits a browser-private copy. The picker and permission responses are simulated so the test can revoke access without OS prompts. IndexedDB stores a real handle. The suite uses link attachments and makes no hosted identity or upload requests. Run the script to include these cases. The normal Playwright command skips them without the isolated fixtures.

### Migration and recovery rehearsal (7.2)

**Local PostgreSQL only.** The [baseline gap](#database-and-hosting) rules out replaying the migration directory on an empty database. The 7.1 fixture uses the current schema directly. For this upgrade test, start with the pre-roadmap Prisma schema at `fc6a841` instead. The only schema changes since that revision are the roadmap relations, tables and sync timestamp.

1. Use the [7.1 setup](#running-the-local-regression-suite-71) for the temporary cluster and two test identities. Verify the cluster data directory, loopback address, port, database and role before any writes. Generate the baseline SQL with Prisma's `migrate diff --from-empty --to-schema` against the historical schema. Give each identity an existing owner, workspace, board, list, card, checklist, checked item, comment and attachment. Capture a consistent `pg_dump -Fc` backup and the owner access results before migration.
2. Against that disposable database only, apply [4.3 connection](apps/api/prisma/migrations/20270102000000_roadmap_connection/migration.sql) then [5.1 sync](apps/api/prisma/migrations/20270103000000_roadmap_sync/migration.sql) in a single `psql -X -1 -v ON_ERROR_STOP=1` invocation with two `-f` arguments. No planning migration or schema push. Prisma reported no difference to the current schema. The one-target check constraint was present. New connected boards saved and synced.
3. Restore the pre-upgrade dump to a separate empty database with `pg_restore -e -1`. Restart the API against the restored database so cached table checks cannot carry over. The roadmap tables were absent. All 20 original rows matched the migrated database, including IDs, ownership and metadata. Before migration, after migration and after restore, both owners got 200 for their own board, unauthenticated reads got 401 and cross-owner board reads, card reads and card edits got 404. An owner edit persisted on the restored copy.

**Release boundary.** Confirm the target branch, schema, recovery point and write pause before any approved rollout. Apply and verify the additive schema before enabling local saves. Both deployed services must understand mapped editing restrictions before the first connection. On failure, stop writes. Roll back an open transaction. After commit, preserve the migrated database and compare a separate restore. Reconcile later writes before any switch. Dropping mappings or reverting to an unaware API would expose connected content to ordinary edits. Prefer a forward fix once connections exist. This rehearsal did not test Neon restoration or change a hosted database.

### MVP 1 release evidence (7.2)

| [PRD §15](PRD.md#15-version-1-success-criteria) | Demonstrated with disposable data |
| --- | --- |
| 1. Startup and ordinary editing | [Local startup](#local-startup-72) on 3025/3021 passed both health routes and the CORS origin check. A pre-upgrade board accepted a completion edit after migration and retained it on reload. |
| 2. Preview, connect and reopen | Chromium previewed this roadmap at focus 7.2 without a save request. The [connected scenario](apps/app/e2e/roadmap.spec.ts) used a browser-private PRD sample. The API suite covered duplicate confirmation. |
| 3–4. Edit externally, sync and reload | The editor tab changed a checkbox, added a task and moved focus. The board stayed at 2/7 until explicit sync, then showed 3/8 and focus 1.2. Repeat sync preserved the lists, comments and link attachment. |
| 5. Recovery | Invalid input and a removal preserved the last good board. After simulated permission loss, reconnection and explicit sync reached 4/8. Source byte checks passed. |

**Hosted behavior simulated locally.** Ran the production Next build and the [API handler](apps/api/src/main.ts) with `VERCEL=1` on loopback against the migrated fixture, even supplying local trial settings at runtime. Signed-in requests to `/roadmap-file` returned 404. The Create menu disabled Markdown, paste and file inputs were absent, and authenticated import, connect and sync requests returned 404. The owner reopened the locally synced board at 4/8. Sync was absent, the dialog was read-only, and mapped title and completion edits returned 404. The second owner received 404 for the page, board and card. The ordinary board remained editable.

## Next milestone

Next, use the native file picker and an external editor for the [personal trial](PRD.md#15-version-1-success-criteria) in [7.2](Roadmap.md#72--deployment-and-release-review). Keep the same browser profile and local origin so the browser can find the saved file handle.

Hosted deployment is deferred. An authorized hosted pair with a shared isolated database and two disposable accounts is needed to repeat the access checks. Follow the [authentication guide](apps/api/docs/better-auth.md) for Google consent and callback and separately confirm production reset delivery with an approved inbox.
