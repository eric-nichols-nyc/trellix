# Trellix development roadmap

[Product requirements](PRD.md) · [Technical decisions and evidence](Architecture.md) · [Working agreement](AGENTS.md)

This file tracks progress. Each numbered feature keeps its ID even when priorities change. Checked tasks record verified work. Open tasks include existing behavior that still needs proof. Earlier verification notes describe their original revisions. Current scope follows the Version 1 PRD section numbers.

## Current Focus

**Current focus — 1.4 Switch from Clerk to Better Auth**

Verify inbox delivery, password recovery, Google consent and a live two-session link before switching production accounts.

Finish the remaining baseline checks and strengthen ordinary boards. Validate the local file boundary early. Deliver phases 4, 5 and 6 before the full AI workflow in phase 3. Phase 3 keeps its existing ID and can proceed independently once shared prerequisites pass. Phase 7 verifies the combined release.

## Phase 0 — Application modernization and audit

Establish what works before changing the product. Depends on the existing checkout and toolchain. Exit when the retained applications have reproducible builds, actionable checks, a tested public entry point and explicit decisions on example workspaces. Workspace ownership can be addressed before the remaining cleanup tasks.

### 0.1 — Establish the development workflow

- [x] Link the product requirements, current architecture and roadmap from the root working agreement.
- [x] Document frontend and API conventions in their respective workspaces.
- [x] Verify local links, referenced source paths and the roadmap's feature numbering.

**Verification.** Checked all seven Markdown files for local link targets, path casing and whitespace. Matched filtered commands to workspace manifests, confirmed unique feature numbers and mapped all eight PRD requirements to roadmap work.

### 0.2 — Align database tooling with Neon

- [x] Remove unused database CLI configuration and update editor guidance and documentation to reflect the current stack.
- [x] Verify that the local API still points to Neon and the Prisma configuration, schema and application dependencies are unchanged.

**Verification.** A repository scan found no remaining references to the retired provider. The local connection hostname matched Neon, and the tracked API, frontend, shared packages and lockfile had no changes.

### 0.3 — Clean up generated files and empty placeholders

- [x] Remove Finder metadata, empty Qodo directories, the redundant public directory placeholder and saved Playwright results from the optimization example.
- [x] Verify the ignore rules with `git check-ignore --no-index`. All seven cleanup paths matched. An unrelated placeholder, a public asset and the Playwright test source remained visible to Git.

### 0.4 — Upgrade Trellix to Node.js 24

- [x] Pin Node.js 24 in `.nvmrc` and the root, frontend and API manifests. Update the setup guides and retain pnpm 10.24.0 and the existing lockfile.
- [x] Verify both apps on Node.js 24.22.1. Both type checks, 28 frontend tests, 4 API tests and uncached production builds passed. The built API and frontend returned HTTP 200 from `/api/health` and `/api/backend-health` on localhost.

**Follow-up.** The frontend health check timed out when Next.js was served at `127.0.0.1`. The cause is unverified. Vercel deployment was outside this local upgrade.

### 0.5 — Audit the Version 1 baseline

- [x] Trace existing behavior and gaps across the frontend, API, database, packages and test infrastructure.
- [x] Record reproducible checks, including unresolved lint and browser failures, in the [verification record](Architecture.md#verification-record).
- [x] Compare local file strategies, document recovery and AI design options, and identify decisions for review.

These checks cover the investigation. Approval, implementation and release verification remain open.

### 0.6 — Restore the browser smoke test

- [ ] Agree on the signed-out landing page assertion and provide matching Playwright browsers in the test environment.
- [ ] Run the smoke test against a known local origin, verify the sign-in entry and explain any differences between localhost and IPv4 loopback.

Feature 1.4 updated the homepage assertion and verified sign-in navigation on localhost using installed browsers. Matching Playwright downloads and the IPv4 comparison remain open.

### 0.7 — Establish actionable lint checks

- [ ] Reproduce the source snapshot results with the installed toolchain and identify why full scans take longer.
- [ ] Resolve findings in focused changes, prioritizing correctness and accessibility. Verify clean checks without disabling rules to hide errors.

### 0.8 — Retire approved demo workspaces

- [ ] Confirm consumers and deployment ownership for each [cleanup candidate](Architecture.md#what-can-be-removed). Record decisions on examples, zone scripts and obsolete migration commands.
- [ ] For each approved removal, update references and lockfile together. Verify a frozen install, retained builds, Storybook and tests before removing the next group.

### 0.9 — Review unused shared packages

- [ ] After 0.8 and the SDK decision in 3.1, check workspace imports, aliases, build scripts and external usage for each candidate package.
- [ ] Remove only approved groups in isolated changes and rerun the retained dependency and build checks.

### 0.10 — Align visible branding and setup instructions

- [ ] Review old product labels and template setup text. Feature 1.4 removed the duplicate header and aligned the environment examples.
- [ ] Verify the signed-out and workspace pages, keyboard navigation and a fresh local setup using documented variable names only.

## Phase 1 — Protect owner data and make setup reproducible

Preserve the sign-in experience and prevent cross-account access under PRD §§6 and 13. Depends on 0.5 and isolated test fixtures. Exit when the HTTP access matrix, provisioning replay and clean database setup pass. Keep the production cutover separate from the isolated migration rehearsal.

### 1.1 — Workspace ownership

A workspace deletion cascades into project data. Inspect the [controller](apps/api/src/workspaces/workspaces.controller.ts), [service](apps/api/src/workspaces/workspaces.service.ts) and [identity flow](Architecture.md#identity-provisioning-and-access).

#### Implementation

- [x] Define the intended access for listing, individual reads, creation, updates, deletion and the owner’s workspace list. Retain the existing operations for compatibility.
- [x] Guard each retained private route and scope every query and mutation to the verified owner. Retire unused routes only after confirming consumers.

#### Verification

- [x] Exercise the actual HTTP handlers with missing credentials, the owner and a second account on disposable fixtures.
- [x] Confirm denied reads expose no private records and denied deletion leaves every dependent row intact.
- [x] Verify the owner can load the dashboard, edit the workspace and create a board. Exercise permitted deletion only with isolated test data.

**Verification.** All six workspace operations returned 401 without a token. A second browser user received 404 on nine read, update and delete attempts against another owner’s workspace, board and card. The server-rendered board hid foreign data. The owner reloaded the dashboard, patched the profile, created a board, saved a list through the browser and deleted a disposable workspace. See [access rules](Architecture.md#identity-provisioning-and-access).

### 1.2 — Repeatable database setup

- [ ] Reconcile the migration history with the [Prisma schema](apps/api/prisma/schema.prisma). Plan backward-compatible backfills, constraints and rollback.
- [ ] Rehearse both empty setup and an upgrade on representative fixtures. Compare ownership, relations, counts and sample board reads before and after.

### 1.3 — Account provisioning and recovery

- [x] Verify initial setup, retry after failed sign-in and sign-out. Feature 1.4 replaced delayed webhook setup with synchronous provisioning.
- [x] Verify that concurrent first requests leave one default workspace and that replaying account deletion is safe.
- [ ] Exercise recovery through a real inbox and confirm the restored session resolves the same owner in both processes. Track the hosted check with 1.4.

**Verification.** Four simultaneous first requests returned 200 with one workspace. Vitest exercised failed sign-in and retry availability. Chrome restored the session after reload, then redirected to sign-in after logout. Reusing the deleted account’s bearer token returned 401 for reads and deletion.

### 1.4 — Switch from Clerk to Better Auth

- [x] Configure Neon-managed Better Auth on an isolated branch, add the identity mapping without resetting data and build both apps using their Vercel preview settings.
- [x] Verify account ownership before linking a new identity to an existing `User.id`. Rehearse migration and rollback with two disposable accounts.
- [x] Retire Clerk webhooks, credentials and SDKs from the two product apps. Replay a test-signed `user.deleted` event and check all dependent records.
- [x] Verify registration, sign-in, session restoration, sign-out, account deletion, concurrent provisioning and the owner checks in 1.1 locally.
- [x] Verify hosted Next.js and NestJS previews together with deployment protection enabled.
- [ ] Verify email delivery and recovery through an inbox, Google consent and the callback. Evaluate self-hosted Better Auth if the managed service cannot support these flows.
- [ ] Rehearse the [two-session link](apps/api/docs/better-auth.md) with a real legacy session on a shared hostname before retiring any live Clerk account.

**Verification.** Both app type checks, 20 API tests, 31 frontend tests, six browser tests and uncached production builds passed. Local Vercel CLI preview builds succeeded for both projects. A production Next.js instance used the locally packaged Nest function for a persisted list edit and account deletion. The subsequent preview fixes added four frontend tests for 35 passing frontend tests in total.

**Preview checks.** Both projects built with branch-specific settings. The first hosted API invocation exposed a CommonJS failure loading `jose`. After switching to native import, the hosted health endpoint returned 200 and the private workspace endpoint returned 401 without an app token. Frontend tests cover malformed health responses, credential forwarding and rejection of untrusted hosts. On PR #5 at `1c84d35`, Chrome returned the Nest health payload through Next.js and received 401 for a private route without a Trellix session. Registration reached the email code prompt. With a disposable identity verified directly on the isolated branch, sign-in opened one workspace, an edit persisted after reload and sign-out blocked access to `/w`. Cleanup removed the test records. Google authorization started, with final consent and callback still open.

**Identity checks.** Disposable fixtures used test-only verification in the isolated branch. The API refused email-only access with 409 and the browser blocked linking without prior proof. Signed test tokens covered both issuers. Two transactional link rehearsals preserved local IDs, workspaces and boards, rejected incorrect proofs and rolled back. Replaying a fixture-signed deletion twice returned 404 and left the user, workspace, board, list and card intact. Google authorization started successfully. Recovery used mocked responses and the service rejected invalid codes. Cleanup removed the test identities and preserved the original records.

## Phase 2 — Make the board reliable for daily planning

Preserve ordinary boards while establishing primitives for both new creation flows. Depends on owner controls for private operations and 1.2 for schema changes. Exit when ordinary creation, editing, ordering, multiple checklists and failure recovery pass in API and browser tests under PRD §§5, 7, 12 and 14.

### 2.1 — Consistent card edits

- [ ] Reconcile board cache keys, local maps and dialog props where the route key differs from the short link.
- [ ] Save a title inline and toggle completion in either view. Verify dialog, direct link, UUID and short-link boards agree after closing and reloading.
- [ ] Test rejected saves and failed background refetches separately. Preserve the last good board and recoverable drafts.

### 2.2 — Persistent ordering

- [ ] Enforce exact membership and uniqueness for bulk reorder. Handle cross-list rebalancing as one consistent operation.
- [ ] Verify same-list, empty-list, cross-list, tightly spaced positions, cancellation and rejected saves. Reload and assert every card occurs exactly once.

### 2.3 — Board creation and discovery

- [ ] Choose a visible workspace destination across header, dashboard and empty state. Keep templates accessible in the manual path.
- [ ] Test two workspaces, independent template instances, starring, search and return navigation. Distinguish a failed fetch from an empty workspace.

### 2.4 — Card context and recovery

- [ ] Render ordered, separately named checklists and preserve item IDs through add, toggle, delete and refresh using the scoped API.
- [ ] Verify two groups with identical task text and an empty group. Reopen after reload, compare badges and roll back a rejected toggle. Preserve manual card completion.
- [ ] Exercise dates, covers, formatted descriptions, comments, attachments and links on the same card. Define recovery for partial copies and uploads.

### 2.5 — Archive and restore boundaries

- [ ] Make closed lists and cards consistent across reads, local maps, drag targets and refresh. Keep completion and archival independent.
- [ ] Verify archived content is excluded from active counts and remains recoverable with comments and attachments intact.

### 2.6 — Ordered board creation and safe content

- [ ] After 1.2 and 2.4, extend transactional creation to ordered checklists and items with server-generated identity and bounded, safely rendered text.
- [ ] Inject a failed child insert and replay a successful request. Verify no incomplete or duplicate tree, safe links and preserved ordering.

### 2.7 — Creation method selection

- [ ] Extend the existing creation menu with manual, AI and Markdown choices. Explain unavailable paths until enabled and keep hosted local-file actions disabled.
- [ ] Verify keyboard selection, descriptions, icons, Back, Cancel and focus return at small and large viewport sizes. Confirm cancellation creates nothing.

## Phase 3 — AI-assisted software planning

Deliver ordinary editable boards from natural language under PRD §9. Depends on 1.1, 2.4, 2.6 and 2.7 for integration. The SDK evaluation can start after audit review. Exit when 3.2 passes against the finished flow. No roadmap file access is needed.

### 3.1 — Define the first assisted planning task

- [ ] Use a software brief and a general-purpose request as acceptance examples. Compare a reusable template, a single TypeScript agent, the existing AI wrapper and direct API calls.
- [ ] Verify server compatibility, schema support, tool limits, citation handling and streamed events. Agree on permitted context, cost ceiling and quality criteria.

### 3.2 — Verify the approved planning workflow

This acceptance feature follows 3.3–3.6 and preserves its original number.

- [ ] Demonstrate detailed and ambiguous prompts through creation, navigation and editing with mocked AI and search. Compare task quality and planning effort with the manual baseline.
- [ ] Test invalid output, authorization failures, quota exhaustion, timeout, cancellation, duplicate submit and failed refinement. Preserve manual planning and prior successful content.

### 3.3 — Prompt and clarification

- [ ] Build the full-screen greeting, editable examples, multiline prompt and cancel flow. Permit one contextual round with up to three questions, choices, custom text and Decide for me.
- [ ] Verify detailed prompts skip clarification, retries preserve text and extra rounds cannot be submitted.

### 3.4 — Methodology and optional research

- [ ] Load separate methodology Markdown for software requests. Allow bounded web research only when useful and preserve clickable citations.
- [ ] Test ordinary requests, software prompts, current-information requests and untrusted search results. Verify no private roadmap data enters requests.

### 3.5 — Validated generation and feedback

- [ ] Stream real activity states, enforce owner budgets, validate the entire plan and create one ordinary board with a default color through 2.6.
- [ ] Verify ordered lists, cards, linked checklists, citations and direct navigation. Ensure no reasoning or secrets appear in progress events.

### 3.6 — Temporary refinement

- [ ] Offer a dismissible refinement panel immediately after generation. Apply validated changes only to the intended board and revision.
- [ ] Verify Finish and dismissal keep the board, stale edits fail safely and a failed change preserves unrelated work.

## Phase 4 — Connect a local Markdown roadmap

Map existing documents without AI under PRD §§10.1–10.7 and 10.12. Begin file feasibility after 0.5. Persist only after 1.1, 1.2, 2.4, 2.6 and 2.7. Exit with an owner-confirmed read-only projection and a demonstrated host boundary.

### 4.1 — Local file authorization and write feasibility

- [ ] Compare the [four access options](Architecture.md#choosing-the-local-file-boundary) against required browsers, consent, Neon storage and permission renewal. Restrict access to one explicitly authorized document.
- [ ] On disposable files, simulate another editor saving during a write. Record supported guarantees, conflict behavior and environments where write-back must stay disabled.
- [ ] Verify hosted client and API cannot enable local file operations. Check denied access, relocated files and relinking.

### 4.2 — Parse and preview

- [ ] Parse this roadmap and the PRD §10.3 example as independent fixtures. Preserve ordered phases, numbered features, H4 groups, direct tasks, prose, links, current focus, empty phases and deferred work.
- [ ] Compare the preview with known titles, counts and completion. Exercise fences, malformed headings, duplicates and unsupported input. Do not write during preview.

### 4.3 — Create a connected board

- [ ] Bind a confirmed document revision to a unique workspace connection and persist the mapping and board together.
- [ ] Verify concurrent confirmations, repeated imports, changed previews and failed child inserts. Reject cross-owner access and accidental duplicate connections.

### 4.4 — Enforce connected editing rules

- [ ] Protect mapped structure and progress at each API entry point. Disable corresponding drag, rename, deletion and standalone completion actions in the UI.
- [ ] Test direct mutation requests, parent actions and nested writes. Preserve scoped comments, attachments, metadata and appearance. Verify standard boards remain editable.

## Phase 5 — Synchronize and write individual checkboxes

Use the file as authority for PRD §§10.8–10.13. Depends on Phase 4 and 2.5. Exit only after byte-preservation and recovery tests pass using disposable files and database fixtures.

### 5.1 — Manual synchronization

- [ ] Read the latest authorized document on explicit Sync. Match existing IDs, preview changes, flag ambiguous matches and apply one validated diff.
- [ ] Verify unchanged sync is idempotent. Exercise renames, moves, duplicate wording and additions. Display last successful sync and stale status when unavailable.

### 5.2 — Archive and reconcile removed content

- [ ] Archive only confirmed removals from a valid parse. Preserve metadata and restore stable identities when reliable.
- [ ] Verify missing, truncated or unreadable files cause no mass archival. Confirm returned content retains attachments and comments.

### 5.3 — Safe completion write-back

- [ ] After 4.1 proves the safety boundary, write only the intended checkbox at the accepted revision and verify it before publishing completion.
- [ ] Compare bytes on check and uncheck across Unicode, CRLF, links, comments and duplicate tasks. Refuse stale, ambiguous or unauthorized writes.

### 5.4 — Interrupted operation recovery

- [ ] Reconcile pending writes after restart or a lost acknowledgment. Offer an explicit recovery action and retain last-known status until resolved.
- [ ] Inject failures on each side of file close and database commit. Verify replay never toggles twice or overwrites a newer document.

## Phase 6 — Show roadmap progress

Expose progress under PRD §11 after 4.3 and 5.1. Verify live completion updates after 5.3. Exit when displayed counts equal source counts regardless of filters.

### 6.1 — Progress calculations

- [ ] Derive card completion from active tasks. Show one overall bar and completed over total for each phase.
- [ ] Check archived and deferred exclusions, mixed states, empty groups, zero tasks and recalculation after sync and toggles.

### 6.2 — Focus and filtering

- [ ] Highlight and link only explicitly matched focus. Support hiding completed cards or phases, identifying partial features and restoring all content.
- [ ] Test out-of-order work, missing focus and filters. Verify neither the source bytes nor the overall denominator changes.

## Phase 7 — Verify Version 1

Require the retained baseline and both new workflows under PRD §§12–15. Exit when release evidence covers local and hosted behavior and all outstanding limitations are recorded.

### 7.1 — Integrated regression suite

- [ ] Run Vitest, owner-scoped database integration tests and Playwright across all three creation methods, edits, retries, sync and filtering. Mock external AI and search.
- [ ] Verify keyboard use, focus, labels, status announcements, contrast, reduced motion and responsive layouts. Resolve dialog accessibility warnings.

### 7.2 — Deployment and release review

- [ ] Verify type checks, lint, clean product builds, migration rehearsal, safe rollback, hosted stream limits and local-only restrictions. Keep live AI evaluations separate and explicitly budgeted.
- [ ] Review every PRD §15 criterion against evidence, update technical decisions and record unresolved failures before declaring completion.

## To Do Later

Version 2 under PRD §16. These items are deliberately outside active completion totals.

- AI-generated backgrounds, card covers and stickers.
- Persistent conversational assistance and multiple specialized agents.
- Automatic file monitoring, synchronization on open and hosted continuous local sync.
- Bidirectional structure editing and reordering connected content by drag and drop.
- GitHub integration, automatic commit or pull request progress, direct Obsidian support and MCP integration.
- Advanced analytics, editable methodology settings and multiple methodology profiles.
- Automatic PRD and architecture generation and exporting Markdown roadmaps from boards.

Earlier deferred ideas still require separate scope decisions.

- Workspace invitations, roles, assignments and shared editing.
- Real-time updates and conflict handling across sessions.
- Cross-board moves, full attachment management and additional board customization.
- Plan limits and billing, if the product requires them.
