# Trellix

Trellix is an existing full-stack Kanban application being extended into an AI-assisted software development planning and project management tool. A workspace contains boards, each board contains ordered lists, and each list contains cards. The main product runs as two processes, a Next.js frontend and a NestJS REST API backed by PostgreSQL.

## Working agreement

Act as the senior full-stack engineer responsible for implementation and verification. Work independently within the requested scope unless instructed otherwise. Inspect the existing implementation before proposing changes. Ask focused questions when ambiguity affects the intended behavior. Preserve existing functionality unless the user explicitly requests a change.

Explain significant architectural decisions and their tradeoffs. Challenge unnecessary complexity, recommend the simplest solution that meets the requirement and avoid abstractions for hypothetical future needs.

Resolve competing priorities in this order.

1. Data integrity and security
2. Correctness and reliability
3. Simplicity and maintainability
4. User experience and accessibility
5. Performance
6. Extensibility

## Project documentation and workflow

Read the relevant sections before implementing a feature. Keep these documents synchronized with significant changes.

| Document | Responsibility |
| --- | --- |
| [PRD.md](PRD.md) | Product requirements, scope and acceptance criteria. Get approval before expanding scope. |
| [Architecture.md](Architecture.md) | Technical decisions, application structure and data flow. Record important tradeoffs when these change. |
| [Roadmap.md](Roadmap.md) | Single source of truth for development progress, verified work and deferred ideas. |

1. **Select the feature.** Follow the user's requested feature or consult **Current Focus**. Work on one roadmap feature at a time unless instructed otherwise. Features may be completed out of sequence. Check dependencies and confirm what will demonstrate completion.
2. **Prepare the branch.** Check `git status --short --branch` and preserve all user changes, including untracked files. Create a feature branch for each independently deliverable feature, or continue on its existing branch. Do not commit, push or merge unless explicitly instructed.
3. **Implement a focused change.** Read the applicable workspace guide below. Keep the diff reviewable and avoid unrelated refactoring. Cover the feature's acceptance criteria and failure paths.
4. **Verify and record.** Run the relevant checks below. Update [Roadmap.md](Roadmap.md) after verification and include the outcome in the completion report. Leave incomplete or unverified work open.

### Roadmap management

- Organize work into numbered phases and features. Keep each feature number stable when moving or reprioritizing it. Break the current feature into independently verifiable checklist items. Keep later phases concise.
- Keep **Current Focus** aligned with the selected feature and its next outstanding check. Put deferred ideas in **To Do Later**. A deferred idea does not authorize implementation.
- Check off only demonstrated results. Record the evidence alongside the feature, such as a passing regression test or a reproducible manual check. Preserve completed items and their numbers as history. Record follow-up work separately.

## Engineering and design standards

- Respect monorepo boundaries. Keep presentation in the frontend and business rules separate from rendering. Keep authorization, sensitive operations and private API keys server-side. Reuse existing components, services, utilities and patterns before adding dependencies.
- Prefer deterministic logic when AI is unnecessary. Validate all AI-generated structured output against an explicit schema before use. Apply the same ownership and business rules to proposed changes as to manual edits. Never let model output confer access or bypass validation.
- Use strict TypeScript. Prefer narrowed types and validated inputs over `any` and unchecked assertions. Keep functions and components small and focused. Match local naming, formatting and lint configuration.
- Preserve the visual language and interaction patterns. Reuse the design system, keep controls clear and uncluttered, and avoid redesigns unless requested. Maintain responsive layouts and keyboard and screen reader access. Handle loading, empty, success and error states.

## Start with the right workspace

1. Look for more specific instructions in the directories you will touch. Read the [frontend guide](apps/app/AGENTS.md) or [API guide](apps/api/AGENTS.md) as applicable.
2. Identify the workspace and read its `package.json`. Run commands below from the Git root. Use the package's actual `name` for pnpm filters. For example, `apps/with-seo` declares `with-jwt`.
3. Trace the feature in the live source. The root README describes the original next-forge template. Some names still contain Trello or Trellnode. Use Trellix for new product copy and keep existing identifiers stable unless renaming is part of the task.

| When working on | Start here |
| --- | --- |
| Product UI, routing, client data | `apps/app` (package `app`). App Router pages live under `apps/app/app`. |
| REST endpoints, authorization, uploads, persistence | `apps/api/src` (package `api`) and `apps/api/prisma/schema.prisma` |
| Shared UI, styling, component examples | `packages/design-system`, `apps/app/app/styles.css`, `apps/storybook/stories` |
| Authentication | `packages/clerk`, `apps/app/proxy.ts`, `apps/api/src/auth`, `apps/api/src/webhooks` |
| Request contracts and ordering | `packages/schemas/src`, `packages/card-positioning/src`, and the consuming API controller |
| Examples and experiments | `apps/with-*`, `apps/testing-lab`, `apps/performance-workshop`. Scope changes to these workspaces when requested. |

Search within the relevant workspace. Root-level `card-drop-review/` and `card-edit-review-files/`, when present, are snapshots that duplicate production filenames. Treat sample JSON, demo media, and feature specs as reference material. Verify behavior against the current code.

Keep generated output out of source edits. Git tracks files under `apps/api/generated/prisma` and `apps/storybook/storybook-static`. Regenerate from source when required and check for incidental diffs after builds. Avoid broad cleanup and overwrite scripts such as `clean` and `bump-ui` during routine work.

## Set up and run

- Use Node 24.x (`.nvmrc`) and the pnpm version pinned in the root manifest. For a fresh checkout, run `pnpm install --frozen-lockfile`. Add dependencies to the consuming workspace and use `workspace:*` for internal packages. Keep `pnpm-lock.yaml` in sync with intentional dependency changes.
- `@repo/schemas` exports compiled files from `dist`. Run `pnpm --filter @repo/schemas build` after editing its source or if those files are missing. Its `prepare` script also runs on install. `@repo/card-positioning` exports TypeScript source directly.
- Use the two filtered dev commands below in separate terminals. The root `pnpm dev` launches unrelated workspaces too.

| Process | Command | Local address |
| --- | --- | --- |
| Nest API | `pnpm --filter api dev` | `http://localhost:3001` with `PORT=3001`. Nest defaults to 3000. |
| Next.js | `pnpm --filter app dev` | `http://localhost:3005` |
| Storybook, when needed | `pnpm --filter storybook dev` | `http://localhost:6006` |

### Environment and connectivity

Use the adjacent `.env.example` files to create missing local configuration. Preserve existing values. Document new variables in the appropriate example and validator. Keep secrets, bearer tokens, and live connection strings out of logs, commits, test fixtures, and review bundles.

- **Frontend** — `apps/app/.env.local` needs the Clerk keys and four redirect paths validated by `packages/clerk/keys.ts`. Add `API_URL` for server loaders even though the example omits it. Set `NEXT_PUBLIC_API_URL` for browser requests. Typically both are `http://localhost:3001` locally. Use origins without a trailing slash or `/api`. The clients append the path. The hosted editors read `NEXT_PUBLIC_TINYMCE_API_KEY`.
- **API** — `apps/api/.env` needs `DATABASE_URL`, `CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY` for the same Clerk application. [Startup validation](apps/api/src/config/env.validation.ts) also requires `CLOUDINARY_URL` or all three individual Cloudinary credentials, even for requests without uploads. If configured, `CLERK_AUTHORIZED_PARTIES` must include the frontend origin used for testing.
- **Diagnose connectivity** — check Nest at `GET /api/health`, then Next at `GET /api/backend-health`. The latter verifies the server's API origin. If initial loads succeed and saves fail, inspect the browser's origin, token, and response separately. Next also handles `DELETE /api/account`. Most product calls go directly to Nest.

## Frontend work

Paths in this section are relative to `apps/app`. The `@/` alias points to that directory. Quote paths containing parentheses or brackets in shell commands.

- Keep initial data loading and server credentials in server components or server helpers. Use client components for interaction, browser APIs, and TanStack Query. Follow the existing `@repo/clerk/server` and `@repo/clerk/client` imports. Keep REST helpers in `lib/api` and reusable query hooks in `queries`.
- Follow the existing route groups. `(marketing)` serves the landing page, `(auth)` hosts Clerk, and `app/(workspace)/layout.tsx` provides the signed-in shell. `/w` resolves a workspace, `/w/[id]` shows its dashboard, and `/b/[id]` opens a board.
- For card navigation, check both `app/(workspace)/@modal/(.)c/[shortlink]/page.tsx` and `app/(workspace)/c/[shortlink]/page.tsx`. They share `lib/api/cards/load-card-route.ts` and the card dialog. Exercise an in-board click, closing back to the board, and a direct visit or reload.
- Reuse `@repo/design-system` primitives, `cn`, and existing Tailwind tokens. Keep product-specific components close to their route. Preserve the workspace's internal scroll containers, keyboard focus, and Escape behavior when changing overlays. For the board switcher, read [its component guide](apps/app/app/%28workspace%29/b/_components/BoardSwitcher/README.md).

### Board and card consistency

1. Trace the server board response through `types/board-detail.ts`, `BoardPageContent`, and `queries/use-board-detail.ts`. The query uses server data for its initial value. Use `boardDetailQueryKey(boardKey)` for cache reads, writes, and invalidation. The route key can be a short link or UUID. A mutation's database ID can differ from the active query key.
2. When changing a field, check the API response, normalizers, optimistic objects, and each consuming view. A board PATCH returns scalar fields. Use `mergeBoardPatchResponseIntoDetail` to preserve nested lists and cards. For optimistic writes, follow the cancellation, snapshot, rollback, and invalidation pattern in `queries/use-create-card.ts`.
3. For title and completion edits, inspect the inline mutations in `ListCard` and `CardBackTitle`, plus `CardBackPanel` and `lib/api/cards/update-card-client.ts`. The board owns the inline title editor. Both views toggle completion. The modal receives server props and refreshes the route after saving. Query invalidation alone does not refresh those props.
4. `use-board-lists-drag.ts` owns the local title and completion maps. Its fingerprint controls synchronization after refetch. `use-board-lists-card-data.ts` derives other metadata and navigation. Check both short-link and ID routes if a modal save leaves the board stale. Verify persistence after reload and rollback on failure.

### Drag and drop

Start in `app/(workspace)/b/_components/BoardList/board-lists.tsx` and `use-board-lists-drag.ts`. The [Storybook drag demo](apps/app/components/dnd-board/README.md) explains the interaction model and uses local sample data.

- Keep transient drag order in `listIds` and `cardsByList`. Compare against the starting snapshot at drop and restore it on cancellation. Persist numeric `pos` values through the existing helpers in `lib/board` and `@repo/card-positioning`.
- Trace `cardMovePersistPayload` through `queries/use-move-card.ts` to the API. A single-card PATCH can change lists within one board. The list positions endpoint expects the destination list's existing cards and only writes positions. Test cross-list moves that also require rebalancing, as well as empty lists, same-list moves, cancellation, and reload.

## API, auth, and database work

Paths in this section are relative to `apps/api`. Check `src/main.ts` for the global `/api` prefix, validation, CORS, and exception handling. Older examples sometimes omit the prefix.

- Follow the feature module, controller, and service structure under `src`. Register new modules in `src/app.module.ts`. Keep runtime imports for injected services and decorated DTO classes. Nest relies on their emitted metadata.
- Trace each controller's actual validation path. Some handlers use a local Zod schema with `ZodValidationPipe`, others use `@repo/schemas`, and decorated DTOs go through the global `ValidationPipe`. It rejects extra properties. For contract changes, compare the API validator with the browser payload and shared exports in `packages/schemas/src/index.ts` at the repo root. Similar names can hide different field sets.
- For private operations, verify `ClerkAuthGuard` coverage and scope service queries to the authenticated owner, including nested resources and move destinations. `@CurrentUser("sub")` supplies a Clerk ID. Check whether the service expects that ID or the local `User.id`. Test missing credentials and access by a second user when changing authorization.
- For provisioning, inspect `src/webhooks`. Signed deliveries to `POST /api/webhooks/clerk` create or update the local user and ensure a default workspace. Preserve raw request bytes for verification and configure the endpoint signing secret. The JWT guard verifies sessions separately. A 404 or empty response from `GET /api/workspaces/mine` triggers the frontend wait screen. Check webhook delivery and ownership before changing that screen.
- For board templates, follow [the template guide](apps/api/docs/board-templates.md), `src/boards/templates/registry.ts`, and the JSON assets copied by `nest-cli.json`. For file uploads, check controller limits and `src/uploads/cloudinary.service.ts` together.

### Database changes

Inspect the current Prisma schema before proposing changes. Prefer backward-compatible migrations. Never reset a database or delete existing data without explicit approval. Preserve authentication and authorization boundaries throughout schema and data changes. Never expose database credentials or private API keys.

Use the API's `prisma/schema.prisma`, `prisma.config.ts`, and injected `PrismaService`. The separate `packages/prisma-neon` workspace has its own schema. The root `migrate` script targets a missing `packages/database` directory.

- From the repo root, `pnpm --filter api db:generate` regenerates the API-local client. API dev and build scripts also run generation. Review generated diffs separately.
- Read the [API database notes](apps/api/README.md) before provisioning or changing a database. Checked-in migrations omit parts of the current schema. Confirm the target before any write. Reserve `pnpm --filter api db:push` for intentional schema synchronization on a development database. Keep resets, destructive seed options, and data-loss flags out of routine verification.
- Maintain the relationship between a card's `boardId` and its list's board. Keep `completed` separate from archival via `closed`. Check cascade behavior for deletes and preserve the distinction between omitted fields and explicit `null` when clearing values.

## Verify the change

Audit existing tests before introducing new test infrastructure. Use Vitest for unit and integration coverage where appropriate and Playwright for critical end-to-end workflows. Cover success, edge cases and failures. Mock external AI services in automated tests, including invalid responses and service failures.

Run the relevant tests, type checks and lint checks from the repository root. A successful compile alone never establishes feature completion.

| Change | Checks |
| --- | --- |
| Frontend | `pnpm --filter app typecheck` and `pnpm --filter app test:run`. For a focused run, append a filename such as `use-create-card.test.tsx`. The plain `test` script can enter watch mode. |
| Nest API | `pnpm --filter api typecheck` and `pnpm --filter api test`. Vitest discovers `src/**/*.spec.ts` in Node. |
| Shared packages | Run the changed package's `typecheck` script, rebuild schemas if affected, and check the dependent apps. Card positioning tests live in `apps/app/__tests__`. |
| Routing or browser behavior | `pnpm --filter app test:e2e` runs Playwright. It starts Next.js only. Authenticated scenarios need a running API and provisioned test account. The existing homepage spec expects an older heading, so inspect the actual assertion on failure. |
| Formatting and lint | Use `pnpm exec biome check` with the changed source paths. See `biome.jsonc` for exclusions and Nest overrides. The root `check` and `fix` scripts fetch the latest Ultracite. |
| Build or packaging | `pnpm exec turbo build --filter=app` or `pnpm exec turbo build --filter=api` includes upstream build tasks. Build both for changes that affect both processes. |

Frontend Vitest uses jsdom and discovers tests under `apps/app/__tests__`, `apps/app/app`, and `apps/app/queries`. For UI changes, also check the affected interaction at relevant viewport sizes. For documentation changes, verify links, paths, and script names against the checkout.

## Completion report

Review `git status --short` and the relevant diffs, including new files. After completing a feature, summarize the following concisely.

- What was implemented and any significant technical decisions or tradeoffs.
- Checks performed and results. Separate confirmed pre-existing failures from new regressions.
- Remaining issues, limitations and unverified behavior.
- Roadmap feature numbers and checklist items completed, with supporting evidence.
- The recommended next feature and any dependency that affects it.
