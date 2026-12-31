# Trellix web app

Trellix is a Trello-style project and task management app. Users sign in, open a workspace, create boards, organize lists, and move cards through a workflow. Cards hold descriptions, due dates, completion status, comments, covers, and attachments.

This directory, `apps/app`, contains the Next.js frontend, its public marketing site, and two small server endpoints. The main REST API and database access live in [`apps/api`](../api). Run both applications for the full experience.

The repository started from next-forge, so the root README still describes the original template. This README describes the implementation in this checkout. Some components and UI strings retain the older names **Trellnode** or **Trello**.

## Contents

- [What the app does](#what-the-app-does)
- [Technology and repository dependencies](#technology-and-repository-dependencies)
- [Local setup](#local-setup)
- [Environment variables](#environment-variables)
- [Routes and navigation](#routes-and-navigation)
- [Directory guide](#directory-guide)
- [Architecture and data flow](#architecture-and-data-flow)
- [API integration](#api-integration)
- [Styling and shared UI](#styling-and-shared-ui)
- [Development and verification](#development-and-verification)
- [Current limitations](#current-limitations)
- [Troubleshooting](#troubleshooting)

## What the app does

### Public site and authentication

- The landing page introduces Trellix through a hero, workflow, features, social proof, testimonials, pricing, and calls to action.
- Clerk supplies sign-in, sign-up, session management, and account UI.
- Signed-in visitors to `/` are redirected to `/w`.
- Workspace, board, and card routes require authentication.

### Workspaces and boards

- The workspace dashboard displays boards, including a starred section.
- Workspace name and description can be edited from the dashboard banner.
- Header search and the board switcher help users navigate the boards supplied by the workspace shell.
- Create-board popovers support a name and color or photo background.
- The template gallery loads templates from the API and creates boards with their predefined content.
- Existing boards support renaming, starring, and closing.

### Lists and cards

- Create, rename, reorder, archive, and delete lists.
- Create cards inline, edit their titles, mark them complete, and delete them.
- Drag cards within a list or between lists on the same board; drag columns to reorder lists.
- Open a card as an overlay while browsing a board, or visit its own URL directly.
- Edit card descriptions with TinyMCE and set or remove due dates.
- Set card covers using colors, provided Unsplash images, or uploaded images.
- Add comments, upload attachments, attach links, and open or download attachments.
- Copy cards into a selected list and position on the same board, optionally copying existing checklists.

Several visible controls are still placeholders or only update local state. See [Current limitations](#current-limitations) before treating the UI as a list of completed features.

## Technology and repository dependencies

Versions below come from the checked-in package manifests.

| Area | Implementation |
| --- | --- |
| Web framework | Next.js 16.0.10 with the App Router |
| UI runtime | React and React DOM 19.2.1 |
| Language | TypeScript |
| Authentication | Clerk, wrapped by `@repo/clerk` |
| Server data in the browser | TanStack Query v5 |
| Drag and drop | `@dnd-kit/react`, `@dnd-kit/dom`, `@dnd-kit/helpers`, and related packages |
| Styling | Tailwind CSS v4 and `@repo/design-system` |
| Rich text | TinyMCE React integration |
| Validation and shared contracts | Zod and `@repo/schemas` |
| Backend | Separate NestJS app in `apps/api` |
| Persistence | PostgreSQL through Prisma in `apps/api` |
| File storage | Cloudinary through the API |
| Tests | Vitest, Testing Library, jsdom, and Playwright |
| Workspace tooling | pnpm 10.24.0 and Turborepo |

### Shared packages used here

| Package | Responsibility |
| --- | --- |
| [`@repo/clerk`](../../packages/clerk) | Clerk client/server exports, authentication provider, environment validation |
| [`@repo/design-system`](../../packages/design-system) | UI primitives, theme support, tooltips, toasts, shared styles, and providers |
| [`@repo/schemas`](../../packages/schemas) | Shared request schemas and ordering types used by frontend and API |
| [`@repo/card-positioning`](../../packages/card-positioning) | Pure card-position calculations used when persisting drag operations |
| [`@repo/typescript-config`](../../packages/typescript-config) | Shared TypeScript configuration |

The active app does not access PostgreSQL directly. Its database schema is [`apps/api/prisma/schema.prisma`](../api/prisma/schema.prisma); the separate `packages/prisma-neon` package is not this frontend's database layer.

Other sibling apps provide examples, labs, or component development environments. You do not need to start all of them to work on Trellix. Storybook is useful for isolated UI work, including the drag-and-drop demo and board switcher.

## Local setup

All commands in this section run from the **repository root** unless stated otherwise.

### 1. Install dependencies

Use Node.js **24.x**, as declared by the root and app manifests, and pnpm **10.24.0**.

```bash
pnpm install --frozen-lockfile
pnpm --filter @repo/schemas build
```

`@repo/schemas` exports compiled files from `dist`. Its `prepare` script also builds them during installation, but the explicit build is useful after changing shared schemas or restoring a checkout without generated output.

### 2. Configure the frontend and API

For a fresh checkout, copy the examples. If these files already exist, edit them instead of overwriting your configuration.

```bash
cp -n apps/app/.env.example apps/app/.env.local
cp -n apps/api/.env.example apps/api/.env
```

Configure the frontend as shown in [Environment variables](#environment-variables). In particular, add **`API_URL`**, which is read by server-side loaders but is currently missing from `apps/app/.env.example`.

Use these local ports consistently:

| Process | Address | Configuration |
| --- | --- | --- |
| Next.js frontend | `http://localhost:3005` | App `dev` script |
| NestJS API | `http://localhost:3001` | Set `PORT=3001` in `apps/api/.env` |

The API otherwise defaults to port **3000**. Setting `PORT=3001` aligns it with the frontend example configuration.

In `apps/api/.env`, configure a development PostgreSQL connection, Clerk keys from the same Clerk application as the frontend, and a Clerk webhook signing secret. The [API startup check](../api/src/config/env.validation.ts) also requires `CLOUDINARY_URL` or all three individual Cloudinary credentials, even if you skip upload testing.

### 3. Prepare a development database

The API owns schema setup and Prisma client generation:

```bash
pnpm --filter api db:generate
pnpm --filter api db:push
```

Run `db:push` against your intended **development database**; it changes the database schema. The checked-in migration history is older than the current Prisma schema, so applying migrations alone does not recreate the full current model. See the [API README](../api/README.md) for that discrepancy and seed options. The root `migrate` script points to `packages/database`, which is not the active API schema location.

### 4. Start both processes

Terminal 1:

```bash
pnpm --filter api dev
```

Terminal 2:

```bash
pnpm --filter app dev
```

Open [Trellix locally](http://localhost:3005).

### 5. Connect Clerk provisioning

A valid Clerk session alone does not create the app's database user or workspace. The API provisions them from Clerk webhooks.

Expose the local API through a public HTTPS tunnel and configure the Clerk webhook endpoint as:

```text
https://<your-api-tunnel-host>/api/webhooks/clerk
```

Use the `/api` prefix: `apps/api/src/main.ts` applies it to all Nest controllers. Some older API documentation omits it.

Configure `CLERK_WEBHOOK_SECRET` in the API with the endpoint's signing secret. The controller handles:

- `user.created` and `user.updated`: synchronize the local user and ensure a default workspace exists.
- `session.created`: synchronize only when the event includes `data.user`.
- `user.deleted`: remove the local user; related records follow the Prisma cascade rules.

For a new account, the handler creates **My workspace** when the user owns no workspace. If your Clerk user already existed before the endpoint was configured, deliver a supported user event for that account. The workspace shell shows a provisioning screen until the API returns a workspace.

### 6. Optional demo content

The API includes a seed script. To attach demo content to your actual, already-provisioned Clerk user:

```bash
SEED_CLERK_USER_ID=user_your_clerk_user_id pnpm --filter api db:seed
```

Without that variable, the seed script uses a synthetic demo user, so those boards will not automatically belong to the account you use to sign in. See the [API seed documentation](../api/README.md) for workspace selection and reset behavior.

## Environment variables

### Frontend: `apps/app/.env.local`

```dotenv
# Clerk keys from the same Clerk application used by the Nest API
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_your_publishable_key
CLERK_SECRET_KEY=sk_your_secret_key

# Required by @repo/clerk/keys
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/w
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/w

# Origin only: do not append /api or a trailing slash
API_URL=http://localhost:3001
NEXT_PUBLIC_API_URL=http://localhost:3001

# Configure for the hosted TinyMCE description/comment editors
NEXT_PUBLIC_TINYMCE_API_KEY=your_tinymce_api_key
```

| Variable | Used by | Purpose |
| --- | --- | --- |
| `API_URL` | Next.js server | Initial board/card/workspace loads, current user, and backend health proxy |
| `NEXT_PUBLIC_API_URL` | Browser | Direct authenticated calls to Nest for queries and mutations |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk frontend | Initializes the Clerk UI and session integration |
| `CLERK_SECRET_KEY` | Clerk server integration | Server authentication and the account-deletion endpoint |
| Four `NEXT_PUBLIC_CLERK_*_URL` variables above | Shared environment schema and Clerk | Authentication route configuration; all four must start with `/` |
| `NEXT_PUBLIC_TINYMCE_API_KEY` | Description and comment editors | API key passed to TinyMCE; omitted from the current example file |

`env.ts` validates the Clerk environment through `@repo/clerk/keys`, and `next.config.ts` imports it. The API URLs and TinyMCE key are not covered by that validation. Although the Clerk key fields are optional in the schema, usable keys are needed to run the authenticated app.

The two API variables normally identify the same service. In a deployed environment, `API_URL` may use an address reachable by the Next.js server while `NEXT_PUBLIC_API_URL` must be reachable by users' browsers. Both helpers append `/api/...` themselves. Public variables are included in the client build; rebuild after changing their production values.

### Backend: `apps/api/.env`

| Variable | Purpose |
| --- | --- |
| `PORT=3001` | Local API port used by this guide |
| `DATABASE_URL` | PostgreSQL connection for the API |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk backend integration |
| `CLERK_WEBHOOK_SECRET` | Webhook signature verification; controller also accepts `CLERK_WEBHOOK_SIGNING_SECRET` |
| `CLERK_AUTHORIZED_PARTIES` | Optional comma-separated frontend origins for JWT verification; include `http://localhost:3005` when enabling it locally |
| `CLOUDINARY_URL` | Combined Cloudinary credentials, as an alternative to the three fields below |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Separate Cloudinary credentials for image and attachment uploads |

Database, Cloudinary secrets, and webhook secrets belong on the API server. They do not need `NEXT_PUBLIC_` versions in this app.

## Routes and navigation

Parenthesized App Router folders group files without adding URL segments.

| Route | Access | Behavior |
| --- | --- | --- |
| `/` | Public | Marketing page; authenticated visitors redirect to `/w` |
| `/sign-in/[[...sign-in]]` | Public | Clerk sign-in flow |
| `/sign-up/[[...sign-up]]` | Public | Clerk sign-up flow |
| `/w` | Authenticated | Resolves the first workspace and redirects to its URL when available |
| `/w/[id]` | Authenticated | Workspace dashboard; accepts workspace ID or short link |
| `/w/new` | Authenticated | Older placeholder page; use the working create-board popovers |
| `/w/members` | Authenticated | Member-management placeholder |
| `/w/settings` | Authenticated | Settings shell and account deletion; workspace settings/deletion are incomplete |
| `/b/[id]` | Authenticated | Board view; route key can be a board short link or ID |
| `/c/[shortlink]` | Authenticated | Card detail; links prefer a card short link and fall back to its ID |
| `/api/backend-health` | Public | Next.js probes Nest's `/api/health` and returns health/error JSON |
| `/api/account` | Authenticated | `DELETE` removes the current Clerk account |

### Card overlays and direct links

`app/(workspace)/@modal/(.)c/[shortlink]/page.tsx` intercepts in-app navigation to a card and renders its detail UI over the current page. A direct visit or reload of `/c/[shortlink]` uses the regular card route. Both call `loadCardRoute()` and render `TrellnodeCardBackDialog`, with `mode="modal"` or `mode="page"`. The parallel slot has a `default.tsx` fallback.

Workspace URL helpers prefer `shortLink` and fall back to `id`. The board cache similarly uses the actual route key. Keep that key separate from the database ID used by mutation endpoints.

## Directory guide

```text
apps/app/
├── app/
│   ├── (marketing)/          Landing page and public-site components
│   ├── (auth)/               Clerk sign-in and sign-up pages
│   ├── (workspace)/
│   │   ├── _components/      Workspace context and provisioning screen
│   │   ├── w/                Dashboard, settings, navigation, board creation
│   │   ├── b/                Board routes and board/list/card-front components
│   │   ├── c/                Card route and card-detail components
│   │   └── @modal/           Intercepted card detail route
│   ├── api/                  Health proxy and account deletion
│   ├── layout.tsx            Root providers, metadata, dynamic rendering
│   ├── styles.css            Fonts and app-specific styling
│   ├── error.tsx             Route error boundary
│   ├── global-error.tsx      Root-layout error boundary
│   └── not-found.tsx         Not-found UI
├── components/               Shared app UI, stacked popover, health alert
│   └── dnd-board/            Isolated drag-and-drop demo for Storybook
├── hooks/                    Shared interaction hooks
├── lib/
│   ├── api/                  Server loaders and browser REST clients
│   ├── board/                Background and list/card position helpers
│   ├── boards/               Board-summary utilities
│   ├── datetime/             Date display helpers
│   ├── ui/                   Portal placement helpers
│   ├── user/                 Display names and initials
│   └── workspaces/           Workspace URL resolution
├── queries/                  TanStack Query queries and mutation hooks
│   └── hooks/                QueryClient factory and provider
├── types/board-detail.ts     UI data types, normalization, board patch merging
├── public/                   Fonts, imagery, icons, sample board JSON
├── __tests__/                Smoke and card-position tests
├── e2e/                      Playwright tests
├── proxy.ts                  Clerk route protection and home redirect
├── env.ts                    Shared Clerk environment validation
└── package.json              App scripts and dependencies
```

Component tests also live beside their source files under `app/` and `queries/`.

## Architecture and data flow

```mermaid
flowchart LR
    Browser[Browser / React UI] -->|Page requests| Next[Next.js server]
    Next -->|API_URL + Clerk bearer token| API[NestJS API]
    Browser -->|NEXT_PUBLIC_API_URL + Clerk bearer token| API
    API -->|Prisma| DB[(PostgreSQL)]
    API -->|File uploads| Cloudinary[Cloudinary]
    Clerk[Clerk] -->|Signed user webhooks| API
```

### Authentication and the workspace shell

1. `proxy.ts` applies Clerk middleware. Public routes are explicitly listed; other matching routes call `auth.protect()`.
2. The workspace layout requests `/api/workspaces/mine` using a server-side Clerk session token.
3. A missing DB user (`404`) or empty workspace list produces the provisioning screen. Network/configuration/server failures produce its error variant.
4. When workspaces are available, the layout loads board summaries and user initials, renders `GlobalHeader`, and supplies `WorkspaceShellProvider`.
5. Dashboard, search, board switcher, and related UI consume this shell data.

The API's Clerk guard verifies JWTs; provisioning happens separately in the webhook handler. This is why successful sign-in and a ready workspace are two distinct steps.

### Initial board load and browser cache

1. `/b/[id]/page.tsx` calls `getBoard()` on the server with `cache: "no-store"`.
2. A `404` becomes Next.js `notFound()`; other errors reach the error boundary.
3. `normalizeBoardDetailPayload()` converts the API response into `BoardDetail`.
4. `BoardPageContent` passes that initial value to `useBoardDetail()`.
5. TanStack Query stores it under `['board', 'detail', boardKey]` and refetches through the browser API client as needed.

The query client is new for each server invocation and reused in the browser. Default query freshness is **60 seconds**. The root layout forces dynamic rendering and includes the query provider and React Query Devtools.

### Mutations and optimistic updates

Many mutation hooks follow this pattern:

1. Obtain a Clerk token with `useAuth().getToken()`.
2. Cancel an in-flight board query and snapshot its cached value.
3. Update the cache immediately so the UI responds before the request completes.
4. Send the authenticated REST request.
5. Restore the snapshot on failure and invalidate the query to reconcile with the server.

Examples include card creation, movement, deletion, and board/list updates. Other actions, such as board creation, use their own navigation/refresh flow; do not assume every action shares the same mutation lifecycle.

Board PATCH responses contain scalar board fields without the nested lists. `mergeBoardPatchResponseIntoDetail()` merges those fields into the existing cached board to avoid wiping out its columns and cards.

### Data model

The main ownership hierarchy is:

```text
User → Workspace → Board → List → Card
                                  ├── Comments
                                  ├── Checklists → Items
                                  └── Attachments
```

Boards also have a user owner, and cards keep both `boardId` and `listId`. The API schema includes labels and optional card assignees, even though the frontend does not expose complete management flows for them.

Key fields to understand:

- `id`: database identity used by mutations.
- `shortLink`: compact route identifier for workspaces, boards, and cards.
- `pos`: numeric ordering value for lists/cards/checklist items.
- `closed`: archived/closed state; it is different from a card's `completed` checkbox.
- `coverColor` / `coverImage`: card cover presentation.
- `attachmentCount`: normalized from the API's `_count.attachments` when supplied.

`types/board-detail.ts` owns frontend normalization. It supplies defaults for optional arrays and fields; it is not a full runtime schema validator for every nested payload.

### Drag-and-drop ordering

The production board uses `useBoardListsDrag()` and separates three concerns:

1. **Interaction:** ordered `listIds` and `cardsByList` are updated while dragging.
2. **Change detection:** the final order is compared with a snapshot; cancellation restores it.
3. **Persistence:** position helpers calculate the request needed to store the order.

Column moves use `suggestedListPositionsForOrder()` and patch the moved list's `pos`. Card moves use `cardMovePersistPayload()` and `KanbanCardPositionCalculator`, producing either a single-card PATCH or a list card-position reorder request when rebalancing is needed. Local ordering is optimistic; mutation hooks reconcile it with the API.

Pointer activation requires an 8-pixel movement, and a keyboard sensor is configured. The separate [`components/dnd-board` demo](components/dnd-board/README.md) illustrates these concepts without production API calls.

### Uploads and account deletion

- Cover images go through `/api/uploads/image`, then the returned image URL is saved on the card.
- File attachments go through `/api/cards/:id/attachments`; links use `/api/cards/:id/attachments/link`.
- The API's Cloudinary service limits cover images to **5 MiB** and attachments to **25 MiB**, with MIME-type allowlists. Cover images support JPEG, PNG, GIF, and WebP.
- Account deletion calls the Next.js `/api/account` endpoint, which deletes the Clerk user and then signs the browser out. Local app-data cleanup depends on delivery of Clerk's `user.deleted` webhook to Nest.

## API integration

These paths are on the **Nest API origin**. Protected requests carry `Authorization: Bearer <Clerk session token>`.

| Method and path | Frontend use |
| --- | --- |
| `GET /api/health` | Backend availability probe |
| `GET /api/users/me` | Current user and initials |
| `GET /api/workspaces/mine` | Workspace gate and dashboard routing |
| `PATCH /api/workspaces/:id` | Workspace name/description |
| `GET /api/boards` | Board summaries |
| `GET /api/boards/:key` | Full board data |
| `POST /api/boards` | Blank or template-based board creation |
| `PATCH /api/boards/:id` | Board fields, starring, closing |
| `GET /api/board-templates` | Template catalog |
| `POST /api/boards/:id/lists` | Create a list |
| `PATCH /api/lists/:id` | Rename, archive, or reposition a list |
| `DELETE /api/lists/:id` | Delete a list |
| `POST /api/lists/:id/cards` | Create or copy a card |
| `PATCH /api/lists/:id/cards/positions` | Persist a reordered sequence of cards |
| `GET /api/cards/:key` | Card detail route data |
| `PATCH /api/cards/:id` | Card metadata or movement |
| `DELETE /api/cards/:id` | Delete a card |
| `POST /api/cards/:id/comments` | Create a comment |
| `POST /api/cards/:id/checklists` | Copy an existing checklist onto a new card |
| `POST /api/checklists/:id/items` | Copy checklist items |
| `POST /api/uploads/image` | Upload a cover image |
| `POST /api/cards/:id/attachments` | Upload an attachment |
| `POST /api/cards/:id/attachments/link` | Attach a URL |

Most request helpers are under `lib/api/`. Checklist-copy requests currently live inside `CopyCardPopover`. Server loaders read `API_URL`; browser helpers use `nestPublicBaseUrl()`. `BoardApiError` preserves HTTP status for callers that distinguish missing resources from other failures.

The two endpoints in this Next.js app are separate from this table: `/api/backend-health` is a same-origin proxy, and `/api/account` calls Clerk directly. Next.js does not proxy the rest of the REST API.

## Styling and shared UI

- `app/styles.css` imports Tailwind and the shared design-system stylesheet, defines app CSS variables, and loads the local Atlassian Sans font.
- Geist Mono supplies the monospace font.
- `DesignSystemProvider` composes theme support, Clerk, tooltips, and toasts.
- Shared buttons, inputs, dialogs, menus, and other primitives come from `@repo/design-system`.
- `components/stacked-popover` supports menus with nested panels, including board creation flows.
- `lib/ui/portal-panel-viewport.ts` helps keep floating panels inside the viewport.
- `next.config.ts` allows optimized remote images from `images.unsplash.com` and `img.clerk.com`, enables AVIF/WebP formats, and transpiles the shared card-positioning, Clerk, and schema packages.

The app uses a fixed-height workspace shell with internal scrolling; the body itself has overflow hidden. Preserve that layout model when adding dashboard, board, or card panels.

## Development and verification

### Commands

Run these from the repository root:

| Command | Purpose |
| --- | --- |
| `pnpm --filter app dev` | Start Next.js on port 3005 |
| `pnpm exec turbo build --filter=app` | Build this app and its workspace build dependencies |
| `pnpm --filter app build` | Build only this app; shared compiled packages must already be available |
| `pnpm --filter app start --port 3005` | Serve the production frontend build on port 3005 |
| `pnpm --filter app typecheck` | TypeScript check without emitting application code |
| `pnpm --filter app lint` | Biome checks |
| `pnpm --filter app lint:fix` | Apply Biome fixes |
| `pnpm --filter app test` | Vitest watch mode |
| `pnpm --filter app test:run` | Run unit/component tests once |
| `pnpm --filter app exec playwright install` | Install browsers used by Playwright |
| `pnpm --filter app test:e2e` | Run Playwright tests |
| `pnpm --filter app test:e2e:ui` | Playwright interactive UI |
| `pnpm --filter app test:e2e:headed` | Playwright with visible browsers |
| `pnpm --filter storybook dev` | Run the sibling Storybook app |

The production `start` script does not set a port itself; the explicit argument above keeps it on the familiar frontend port. A frontend build does not build or start the Nest API. Build and run that separately with `pnpm --filter api build` and `pnpm --filter api start`.

### Existing test coverage

Vitest uses jsdom and Testing Library. It discovers tests in `__tests__/`, `app/`, and `queries/`. Existing tests cover basic positioning, optimistic card creation and rollback, quick-add form behavior, board renaming, card navigation/click behavior, the global header, and the card dialog's width behavior.

Playwright is configured for Chromium, Firefox, and WebKit at `http://localhost:3005`. It starts `pnpm dev` for the frontend and can reuse an existing server outside CI; it does not start the Nest API or provision Clerk users.

**Known stale E2E assertion:** `e2e/home.spec.ts` expects an H1 named `App`, while the current landing-page hero reads “Organize work. Ship faster.” The existing E2E file is not yet a reliable validation of the current landing page. Authenticated board workflows also need broader end-to-end coverage.

These are available commands and source-level coverage observations, not a claim that the build or test suite passes in every environment.

### Where to make changes

- **New API operation:** add a browser helper under `lib/api/`, then a query/mutation hook under `queries/`. Keep matching backend behavior in `apps/api`.
- **Shared request shape:** update `packages/schemas`, rebuild it, and update both consumers.
- **Board/card response fields:** update `types/board-detail.ts`, including normalization and any affected optimistic objects.
- **Board interactions:** start in `app/(workspace)/b/_components/BoardList`; keep position calculations in pure helpers under `lib/board` or `@repo/card-positioning`.
- **Card detail:** update `app/(workspace)/c/_components` and verify both direct and intercepted routes.
- **Cross-page workspace data:** inspect `WorkspaceShellProvider`, the workspace layout, and any required `router.refresh()` behavior.
- **Reusable UI:** use the shared design system and the existing app CSS variables.

## Current limitations

These distinctions are visible in the source and are useful when testing or planning further work:

| Area | Current state |
| --- | --- |
| `/w/new` | Stale placeholder text says creation is unavailable; the header/dashboard creation flows are implemented |
| Workspace members | `/w/members` is a placeholder |
| Workspace settings | Profile/default controls on the settings page are stubs; dashboard name/description editing is implemented |
| Workspace deletion | Button is disabled |
| Checklist editing | Existing items are displayed, but add/toggle/delete in `CardBackChecklist` only changes local component state and is not persisted |
| Checklist copying | Implemented through sequential REST requests; an interrupted copy can leave a partially copied card/checklist tree |
| Labels and member assignment | Visible quick-add controls do not implement complete management flows; label copying is unavailable |
| Move menus | Card move buttons/popover are incomplete; drag-and-drop is the implemented movement path |
| Change board background | The existing-board menu button has no action; background selection works during board creation |
| Attachment edit/remove | Default Edit opens the attachment URL; default Remove reports that removal is unavailable |
| Extra board/header controls | Several actions are marked “Coming soon” or are presentation-only |
| Live collaboration | The reviewed board flow uses requests, cache updates, and refetching; it has no live board subscription transport |
| Pricing and plan enforcement | Marketing pricing is present. `lib/constants.ts` declares `MAX_ACTIVE_BOARDS = 5`, but the reviewed app/API code does not wire up that limit; do not infer an enforced plan from the constant or marketing copy |
| Tests | A stale homepage E2E assertion and limited authenticated-flow coverage remain |

The database and API expose more capabilities than the frontend currently connects. A database model, API endpoint, dependency, or visible button alone does not mean its full product workflow is implemented.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| “API_URL is not set” | Add `API_URL` to `apps/app/.env.local`; copying the current example alone is insufficient |
| Page loads, but edits fail | Check `NEXT_PUBLIC_API_URL`, browser access to the API, the Clerk token, and CORS |
| API requests return 404 with duplicated paths | Use an origin without `/api` in both API URL variables; the clients append it |
| Backend-unreachable alert | Check the API process and port, then `/api/backend-health` on the frontend and `/api/health` on the API |
| Sign-in works but workspace stays on provisioning screen | Check webhook delivery to `/api/webhooks/clerk`, its signing secret, and the local `User`/`Workspace` rows for the current Clerk ID |
| Webhook returns success but creates no user | Inspect its response body; unsupported events or a session event without `data.user` can return `synced: false` |
| Authenticated API request returns 401 | Confirm matching Clerk application keys and any `CLERK_AUTHORIZED_PARTIES` origin restrictions |
| Seeded boards are missing | Confirm you seeded the real Clerk user and correct workspace/database rather than the synthetic demo account |
| Missing database tables | Compare the live development database with `apps/api/prisma/schema.prisma`; migration history is incomplete |
| Cannot resolve `@repo/schemas` | Run `pnpm --filter @repo/schemas build` and confirm workspace dependencies were installed |
| TinyMCE fails to initialize | Check `NEXT_PUBLIC_TINYMCE_API_KEY` and the hosted editor configuration |
| Upload fails | Check Cloudinary credentials in the API, file size, MIME type, and the API response |
| New image host fails with `next/image` | Check `next.config.ts` remote image patterns before using that host with optimized images |
| Account deleted but backend data remains | Confirm the API received and processed Clerk's `user.deleted` webhook |

The health alert runs on mount and every 60 seconds. It suppresses repeated unhealthy-response alerts within the tab session and clears that suppression after a successful check. Route and root-layout error boundaries provide separate fallback screens; development error views include additional details.

### Further source references

- [API setup and operations](../api/README.md)
- [Shared schemas](../../packages/schemas/README.md)
- [Drag-and-drop demo and ordering concepts](components/dnd-board/README.md)
- [Board switcher implementation](app/%28workspace%29/b/_components/BoardSwitcher/README.md)
