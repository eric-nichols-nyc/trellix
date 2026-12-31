# Trellix development roadmap

[Product requirements](PRD.md) · [Technical decisions and evidence](Architecture.md) · [Working agreement](AGENTS.md)

Check off each task when you can demonstrate its outcome. Keep feature numbers stable when priorities change. An open task may describe existing behavior that still needs verification. Earlier results apply to the revision tested.

## Current Focus

**Current focus — 7.2 Deployment and release review**

**Next in [7.2](#72--deployment-and-release-review).** Try the [personal workflow](PRD.md#15-version-1-success-criteria) on a real project. Local startup, builds and migration recovery passed. Hosted deployment and its checks are deferred.

**MVP 1.** Connect one roadmap, work in Codex or Cursor, then click **Sync Roadmap** to see current focus and progress on the same board. Keep the file read-only in Trellix. Ordinary boards and one-time copies stay editable.

| Milestone | What to demonstrate |
| --- | --- |
| Already verified | 1.4 is live. The owner signed in and reopened both original boards. Local checks passed for 4.1–4.4, [manual sync](#51--manual-synchronization) and [saved progress](#61--progress-calculations) on disposable data. |
| [6.2](#62--focus-and-filtering) | Verified keyboard navigation to the current feature and its first unchecked task on a saved board. |
| [7.1](#71--integrated-regression-suite) | Verified ordinary and connected boards with disposable data. [Release review and personal use](#72--deployment-and-release-review) remain open. |

**AI boards.** Live [creation](#35--validated-generation-and-feedback) and [background selection](#37--unsplash-integration-for-board-backgrounds) passed on the personal local account. The [clarification](#33--prompt-and-clarification) and [Board chat](#36--temporary-refinement) trials remain open. Run the museum edit during a new Paris board’s initial session. Further live requests use OpenAI credits.

Earlier phases preserve evidence and stable feature numbers. Deferred features retain short references. Their open tasks live in [To Do Later](#to-do-later), outside active progress. Test on isolated data. Before changing the existing Neon schema, review the migration and rehearse recovery.

## Phase 0 — Application modernization and audit

Keep the verified baseline. Limit remaining MVP work to checks needed for the personal workflow. Defer broad cleanup.

### 0.1 — Establish the development workflow

- [x] Link [PRD.md](PRD.md) from the root working agreement.
- [x] Link [Architecture.md](Architecture.md) from the root working agreement.
- [x] Link this roadmap from the root working agreement.
- [x] Document frontend conventions in [apps/app/AGENTS.md](apps/app/AGENTS.md).
- [x] Document API conventions in [apps/api/AGENTS.md](apps/api/AGENTS.md).
- [x] Check local Markdown links.
- [x] Verify the case of referenced source paths.
- [x] Check that each feature number is unique.

**Verification.** Checked all seven Markdown files for local link targets, path casing and whitespace. Matched filtered commands to workspace manifests, confirmed unique feature numbers and mapped all eight PRD requirements to roadmap work.

### 0.2 — Align database tooling with Neon

- [x] Remove the unused database CLI configuration.
- [x] Update editor guidance for the current database stack.
- [x] Update the database setup documentation.
- [x] Confirm that the local API points to Neon.
- [x] Verify the Prisma configuration stayed unchanged.
- [x] Verify the Prisma schema stayed unchanged.
- [x] Verify application dependencies stayed unchanged.

**Verification.** A repository scan found no remaining references to the retired provider. The local connection hostname matched Neon, and the tracked API, frontend, shared packages and lockfile had no changes.

### 0.3 — Clean up generated files and empty placeholders

- [x] Remove Finder metadata.
- [x] Remove empty Qodo directories.
- [x] Remove the redundant public directory placeholder.
- [x] Remove saved Playwright results from the optimization example.
- [x] Check all seven cleanup paths with `git check-ignore --no-index`.
- [x] Confirm Git still sees an unrelated placeholder.
- [x] Confirm Git still sees a public asset.
- [x] Confirm Git still sees the Playwright test source.

### 0.4 — Upgrade Trellix to Node.js 24

- [x] Pin Node.js 24 in [.nvmrc](.nvmrc).
- [x] Set the Node.js 24 requirement in the root manifest.
- [x] Set the Node.js 24 requirement in the frontend manifest.
- [x] Set the Node.js 24 requirement in the API manifest.
- [x] Update the setup guides for Node.js 24.
- [x] Retain pnpm 10.24.0.
- [x] Keep the existing lockfile.
- [x] Pass the frontend type check on Node.js 24.22.1.
- [x] Pass the API type check on Node.js 24.22.1.
- [x] Pass all 28 frontend tests.
- [x] Pass all four API tests.
- [x] Build the frontend without cached output.
- [x] Build the API without cached output.
- [x] Confirm `/api/health` returns HTTP 200 on localhost.
- [x] Confirm `/api/backend-health` returns HTTP 200 on localhost.

**Follow-up.** The frontend health check timed out when Next.js was served at `127.0.0.1`. The cause is unverified. Vercel deployment was outside this local upgrade.

### 0.5 — Audit the Version 1 baseline

- [x] Trace the existing frontend workflows.
- [x] Identify gaps in API coverage.
- [x] Review the database schema against the product requirements.
- [x] Map dependencies between shared packages.
- [x] Inventory the existing test infrastructure.
- [x] Record reproducible checks in the [verification record](Architecture.md#verification-record).
- [x] Document unresolved lint failures.
- [x] Document browser test failures.
- [x] Compare local file access strategies.
- [x] Evaluate recovery after interrupted document updates.
- [x] Compare AI planning approaches.
- [x] Identify technical decisions that need review.

These checks cover the audit. Each feature below tracks its own implementation and release evidence.

### 0.6 — Restore the browser smoke test

- [ ] Verify the signed-out landing page and sign-in entry with the installed Playwright browsers on the configured local origin.

### 0.7 — Establish actionable lint checks

- [ ] Run the agreed lint checks on affected files and separate new regressions from [existing findings](Architecture.md#verification-record).

### 0.8 — Retire approved demo workspaces

Deferred. Keep examples intact until ownership and deployments are reviewed.

### 0.9 — Review unused shared packages

Deferred until 0.8 and the SDK decision in 3.1.

### 0.10 — Align visible branding and setup instructions

Branding cleanup is deferred. [7.2](#72--deployment-and-release-review) covers the local startup steps needed now.

## Phase 1 — Protect owner data and make setup reproducible

Preserve sign-in and prevent cross-account access under PRD §§6 and 13. Verify owner access, repeat sign-in and data integrity on the existing installation.

### 1.1 — Workspace ownership

A workspace deletion cascades into project data. Inspect the [controller](apps/api/src/workspaces/workspaces.controller.ts), [service](apps/api/src/workspaces/workspaces.service.ts) and [identity flow](Architecture.md#identity-provisioning-and-access).

#### Access matrix

- [x] Define who can list all workspaces.
- [x] Define who can read one workspace.
- [x] Define who can create a workspace.
- [x] Define who can update a workspace.
- [x] Define who can delete a workspace.
- [x] Define what the signed-in user's workspace list may return.
- [x] Identify workspace operations unused by the Trellix frontend.

#### Implementation

- [x] Require authentication on every retained private route.
- [x] Scope reads to the verified owner.
- [x] Scope mutations to the verified owner.
- [ ] Confirm whether any clients still use each route proposed for removal.
- [ ] Retire only routes with no remaining consumers.

#### HTTP verification on disposable data

- [x] Request each private operation without credentials.
- [x] Request each operation as the owner.
- [x] Repeat the requests as a second user.
- [x] Confirm denied reads expose no private records.
- [x] Verify a denied deletion leaves every dependent row intact.
- [x] Load the dashboard as the owner.
- [x] Edit a workspace as the owner.
- [x] Create a board in the owner's workspace.
- [x] Delete an isolated workspace as its owner.

**Evidence.** Both disposable owners exercised all six [workspace operations](Architecture.md#identity-provisioning-and-access). Lists returned only the caller's records. Anonymous requests returned 401. Nine cross-owner attempts to read, update or delete a workspace, board or card returned 404. The foreign board was hidden in server rendering. The owner could still read the entire test chain.

**Route review.** The frontend calls [`GET /api/workspaces/mine`](apps/app/lib/api/workspaces/get-my-workspaces.ts) and [`PATCH /api/workspaces/:id`](apps/app/lib/api/workspaces/patch-workspace-client.ts). A repository search found no frontend callers for listing all workspaces, reading one by ID, creating one or deleting one. Keep those four routes until external usage is checked.

### 1.2 — Repeatable database setup

**Existing installation verified for checklist work.** A read-only check of the database configured for local development found the required fields and all eight relationships checked from workspace ownership through checklist items. Every board matched its workspace owner and every card matched its list’s board. The missing tables below affect fresh installs. The two remaining setup tasks are in [To Do Later](#to-do-later).

- [x] Compare the seven earlier migrations and the identity migration with the [Prisma schema](apps/api/prisma/schema.prisma).
- [x] Verify the existing database has the fields and relationships needed to load named checklists and their items.
- [x] Identify missing database constraints.
- [x] Document how to roll back the upgrade.
- [x] Rehearse an upgrade on representative fixtures.
- [x] Compare ownership before and after migration.
- [x] Check that parent-child relationships survive migration.
- [x] Compare row counts against expected changes.
- [x] Read a sample board after migration.

**Evidence.** A transaction replayed all eight migrations into an empty schema on the isolated Neon branch. The replay created only five of the eleven product tables. A separate rehearsal applied the [identity change](apps/api/prisma/migrations/20261230000000_better_auth_identity/migration.sql) to temporary copies of all eleven existing tables. All prior fields and counts matched, including three owners, four workspaces, three boards, eighteen lists, 39 cards, one comment and two attachments. The board-to-owner join worked. Rolling back the migration restored the legacy table shape. The [production cutover](#14--switch-from-clerk-to-better-auth) verified the recovery copy and preserved the existing board data. The upgrade succeeded on an existing database. A fresh installation still lacks six tables and twelve foreign keys.

### 1.3 — Account provisioning and recovery

- [x] Verify that first sign-in provisions a user.
- [x] Test the waiting screen while a workspace is unavailable.
- [x] Retry after an empty workspace response.
- [x] Test sign-out while setup is pending.
- [x] Attempt concurrent provisioning for the same account.
- [x] Prevent duplicate default workspaces if the race reproduces.
- [x] Verify repeated owner requests leave exactly one default workspace.
- [x] Repeat a deletion without damaging other accounts.
- [x] Trace user lookup from Next.js through NestJS.
- [x] Verify the browser recovers after the API user becomes available.
- [x] Recover access by email and confirm both applications resolve the same owner.

**Evidence.** Four simultaneous requests with one new identity returned one workspace. A duplicate signup returned 422. With a disposable workspace absent, the waiting screen allowed sign-out. After sign-in, creating the workspace and choosing Retry opened the dashboard. On the isolated branch, a real reset code reached the test inbox. The previous password and token refresh both failed with 401. The new login recovered the same local user, managed identity and workspace through Next and Nest.

### 1.4 — Switch from Clerk to Better Auth

**Production cutover complete.** [PR #5](https://github.com/eric-nichols-nyc/trellix/pull/5) merged into `main` on December 31, 2026 UTC. Next.js uses Neon-managed Better Auth. Nest verifies the token and resolves the active identity to a Trellix owner. Registration starts a session without an email challenge. Password reset requires a delivered code. An email match alone never transfers data.

- [x] Evaluate Neon-managed Better Auth on Vercel with Next.js.
- [x] Verify NestJS can validate the resulting session.
- [x] Verify account ownership before linking an existing user ID.
- [x] Rehearse linking two disposable owners in isolated transactions.
- [x] Roll back the two test links and verify their original mappings.
- [x] Repeat the access matrix from 1.1.

#### Authentication and release verification

- [x] Complete signup without a Clerk webhook or email challenge.
- [x] Restore a session after reload.
- [x] Recover account access.
- [x] Verify sign-out clears browser access to the workspace.
- [x] Delete a test account.
- [x] Confirm exactly one default workspace is created without Clerk.
- [x] Verify password reset delivery through a real inbox.
- [x] Reject expired sessions and expired JWTs.
- [x] Start Google authorization and reject an untrusted return URL.
- [x] Remove the old provider SDK, sign-in, transfer prompt, session verifier and public transfer route.
- [x] Rehearse the one-time owner mapping on a temporary table and reject wrong or repeated subjects.
- [x] Confirm that two replays of a test-signed Clerk deletion cannot delete data.
- [x] Restore an isolated branch at a fresh recovery point and reconcile later fixture writes.
- [x] Stage the approved Better Auth variables for the frontend and API.
- [x] Merge Better Auth with the read-only roadmap features on `main`.
- [x] Verify the local frontend and API use the same Neon Auth endpoint.
- [x] Verify the local database identity migration and unique owner mapping constraint.
- [x] Confirm both production domains serve the merged revision.
- [x] Check API health through the production frontend.
- [x] Confirm the production API denies anonymous workspace access.

**Production verification.** The owner used the dedicated Trellix Google client in testing mode. The [release review](#72--deployment-and-release-review) retains two open authentication checks. Google consent was verified with the owner’s account, and password reset delivery was verified only on an isolated branch.

- [x] Confirm Google sign-in on the production domain.
- [x] Confirm the mapped owner can reopen the original boards after a second sign-in.
- [x] Confirm the production identity migration is recorded.
- [x] Verify the recovery point used for the release.
- [x] Reconcile writes made during the switch.
- [x] Confirm every legacy Clerk webhook receiver is disabled.

**Production sign-in.** Both Vercel projects deployed [`c394aa8`](https://github.com/eric-nichols-nyc/trellix/commit/c394aa84640c6d6dfa42d0babbf01de25678d2d1). The owner completed Google consent, opened both boards, signed out and signed in again. Reloading after the final deployment restored the same workspace. The account retained two workspaces, two boards, 14 lists and 25 cards. The two other owner records and their data were preserved without assigning them to the signed-in account.

**Data integrity.** With writes paused, the recovery copy taken on December 31 at 02:26 UTC matched all eleven product tables and migration history. Prisma recorded the [identity migration](apps/api/prisma/migrations/20261230000000_better_auth_identity/migration.sql) with the expected checksum. The final comparison found only the intended owner mapping and timestamp change in the product tables. All three owners, four workspaces, three boards, 18 lists and 39 cards were preserved.

**Deployment and access.** Both Clerk webhooks were disabled and the old API was paused. Both Vercel projects were rebuilt without Clerk variables and automatic production domain assignment was restored. The frontend health check returned 200, anonymous workspace access returned 401 and the retired webhook and transfer routes returned 404.

**Local verification.** Both environment validators passed. The configured Neon endpoint returned a signing key. A read-only database check confirmed the recorded migration, nullable legacy ID and unique UUID mapping. The API on port 3001 and frontend on port 3005 passed their health checks.

**Preview verification.** The [account route tests](apps/app/__tests__/account-route.test.ts) check that no transfer action is exported and deletion requires a same-origin authenticated request. Nest returned 404 for the removed transfer and webhook routes. The owner confirmed Google login and repeat access in preview. A read-only check found the same local owner and two boards in both environments. The [one-time mapping](apps/api/docs/better-auth.md#keep-an-existing-workspace) succeeded once on a temporary table in the isolated branch and the transaction rolled back. That rehearsal left production data unchanged.

**Removal checks.** The frozen install, both builds, app and API type checks, four package type checks, 88 frontend tests, 18 API tests and six browser tests passed. Scoped Biome checked 15 files. The production recovery rehearsal matched all eleven product tables and migration history on a separate restore.

**Earlier identity checks.** Before the transfer UI was retired, the API refused email-only linking and the UI blocked a missing legacy proof. Two transactional tests retained the local owner, workspaces, boards, lists, cards, assignments, labels, checklists, items, comments and attachments. Wrong and repeated proofs failed. A read-only join confirmed an existing dual-mapped owner still had one workspace, two boards, fourteen lists and 25 cards. Both deletion webhook requests returned 404 and the test chain remained intact.

**Recovery rehearsal.** A new Neon child restored at the recorded WAL position matched all eleven product tables. A later workspace rename and new board were absent as expected. Replaying just those two changes on the child reproduced the source contents. Removing the source fixture restored its baseline. This was an isolated [point-in-time rehearsal](apps/api/docs/better-auth.md#recovery-rehearsal). No production restore was attempted.

**Earlier two-session rehearsal (retired).** A live Better Auth session and a temporary local signing service exercised the actual Next and Nest routes. The browser displayed the link prompt. Cross-origin submission, a missing cookie, the wrong authorized party, an unrelated subject and replay all failed. The successful link retained the owner and both boards after reload. The current release uses only Better Auth.

**Session checks.** Chromium opened a new account directly and reloaded its dashboard with no signup code. Expiring a disposable managed session blocked token issuance with 401 and redirected to sign-in after the session cache cleared. An issued bearer can still work until expiry after logout. Deleting the managed identity blocks it immediately.

**Integrated checks.** With Node 24.22.1 and pnpm 10.24.0 the frozen install, both type checks, 82 frontend tests, 21 API tests, six pinned Playwright cases and both uncached production builds passed. A scoped Biome check passed on fifteen source and test files. Removing the six disposable accounts left all eleven product tables identical to their initial contents.

**Earlier provider regression checks.** Four tests for the retired route covered cross-origin rejection, missing proofs, restricted forwarding and conflict handling. The [login form test](apps/app/app/%28auth%29/auth-form.test.tsx) checks the Google callback destination and retry. Both type checks, 87 frontend tests, 21 API tests and scoped Biome passed. After a Chromium timing failure, the browser test now waits for signup navigation before asserting the form. All six pinned Playwright checks passed after restarting Next.

**Hosted evidence.** On PR #5 at `1c84d35`, protected previews served health, denied anonymous workspace reads and persisted a workspace edit after login with a disposable identity. The API uses a native dynamic import of jose and the protected browser client uses the same-team rewrite. The registration flow has since changed. See the PR for current deployment results.

## Phase 2 — Make the board reliable for daily planning

Preserve ordinary boards while adding connected creation. Keep private operations scoped to the owner. Verify creation, editing, ordering, multiple checklists and failure recovery in API and browser tests under PRD §§5, 7, 12 and 14.

**Verification scope.** The app and API suites passed 96 and 26 tests respectively. The app, API and shared schemas passed type checking. The browser checks used Chromium, a local Next.js server and Nest with test identities and disposable PostgreSQL records. The database check in 2.6 used the configured Neon database separately. No migration was required.

### 2.1 — Consistent card edits

#### Save and refresh

- [x] Match the board cache entry when the route key differs from the short link.
- [x] Update the local card map after a save.
- [x] Refresh the open dialog with the saved card.
- [x] Save a card title inline on the board.
- [x] Save a title in the card dialog.
- [x] Toggle completion on the board.
- [x] Toggle completion in the dialog.

#### Verify the saved state

- [x] Reopen the dialog after a board edit.
- [x] Close the dialog after an edit and compare the board card.
- [x] Open the edited card by direct link.
- [x] Reload a board opened by UUID.
- [x] Reload the same board by short link.
- [x] Keep a rejected title draft available for retry.
- [x] Restore the confirmed completion state after a rejected toggle.
- [x] Preserve the last good board when a background refetch fails.

**Evidence.** Chromium saved edits in both directions, opened the direct card URL and reloaded both board routes. Rejected edits preserved the title draft and restored completion. A failed refetch left the saved title visible. [Cache tests](apps/app/queries/board-detail-query.test.ts) also check isolation from other boards.

### 2.2 — Persistent ordering

- [x] Reject a bulk reorder that omits a list member.
- [x] Reject an unexpected card in a reorder.
- [x] Reject duplicate card IDs.
- [x] Rebalance both lists in one operation for a cross-list move.
- [x] Move a card within the same list.
- [x] Drop a card into an empty list.
- [x] Move a card between populated lists.
- [x] Reorder cards with tightly spaced positions.
- [x] Cancel a drag without changing the saved order.
- [x] Recover the prior order after a rejected save.
- [x] Reload each board and confirm every card occurs exactly once.

**Evidence.** The [ordering tests](apps/api/src/cards/cards.service.spec.ts) and HTTP checks covered invalid membership and a two-list transfer. Reload preserved all 18 distinct card IDs. Chromium sent no save on Escape and restored the prior order after a rejected drop.

### 2.3 — Board creation and discovery

- [x] Show the destination workspace in the header creation menu.
- [x] Show the destination on the dashboard creation tile.
- [x] Show the destination in the empty workspace.
- [x] Keep templates available during manual creation.
- [x] Create boards in two workspaces and verify their destinations.
- [x] Edit one template instance without changing another.
- [x] Star a board and verify it appears in starred results.
- [x] Find a board by search.
- [x] Navigate back to the originating workspace.
- [x] Show a fetch failure separately from the empty state.

**Evidence.** Two workspaces received independent copies of a template. Chromium checked creation, starred results, search and the link back to the board’s workspace. A simulated 503 showed the retry message in place of the empty workspace prompt.

### 2.4 — Card context and recovery

#### Checklists

These checks cover ordinary cards. Connected items follow the read-only rules in 4.4.

- [x] Render each checklist under its own name.
- [x] Preserve checklist order after reload.
- [x] Preserve item order within each group after reload.
- [x] Show the saved completion state of each item after reload.
- [x] Test identical task text in two groups.
- [x] Render an empty checklist.
- [x] Compare the card badge with the item totals.
- [x] Reopen a saved sample card through the board and its direct URL to verify the full API and dialog flow.

**Display checks.** The [component tests](apps/app/app/%28workspace%29/c/_components/CardBackChecklist/card-back-checklist.test.tsx) cover repeated labels, an empty group, ordering, rollback and badge counts. Chromium added a group and an item, toggled the item, reopened its direct URL, deleted the item and verified that the group stayed empty. The board badge changed from 1/7 to 2/8 and back. The card stayed complete.

**Ordinary card edits**

- [x] Add an item through the scoped API and retain its assigned ID.
- [x] Toggle the intended item by ID.
- [x] Delete one item without changing sibling IDs.
- [x] Refresh and verify retained IDs.
- [x] Roll back a rejected toggle.
- [x] Verify manual card completion remains independent.

#### Other content on the same card

- [x] Save a date.
- [x] Set a cover.
- [x] Reopen a formatted description.
- [x] Add a comment.
- [x] Attach a file.
- [x] Follow a saved link.
- [x] Define recovery for a partial copy.
- [x] Define recovery for an interrupted upload.

**Recovery.** Copy writes the card and selected checklists together. A failed child insert aborts the copy. On an interrupted upload, refresh the attachment list before retrying to avoid a duplicate. HTTP checks simulated Cloudinary success and failure. Chromium verified the description and opened a saved link against an intercepted destination. Live Cloudinary and TinyMCE services were outside these checks.

### 2.5 — Archive and restore boundaries

- [x] Exclude archived lists from active board reads.
- [x] Exclude archived cards from active board reads.
- [x] Update local maps after archival.
- [x] Remove archived content from drag targets.
- [x] Refresh the board and verify archived content stays hidden.
- [x] Verify completing a card does not archive it.
- [x] Exclude archived content from active counts.
- [x] Restore an archived card with its comments intact.
- [x] Verify its attachments are still available.

**Evidence.** The API checks archived and restored a list and a card. Chromium reloaded the board with the card hidden, then restored it from the board menu. The card retained one comment and two attachments.

### 2.6 — Ordered board creation and safe content

- [x] Load the 2.4 checklist fixtures from the existing database on a disposable board.
- [x] Create ordered checklists in the board transaction.
- [x] Create items in their original order.
- [x] Assign all new record IDs on the server.
- [x] Reject text exceeding the agreed limits.
- [x] Render untrusted text safely.
- [x] Check links before rendering them.
- [x] Force a child insert to fail and verify the whole tree rolls back.
- [x] Replay a successful request and verify only one board exists.
- [x] Reload the tree and compare its order with the input.

**Evidence.** The configured Neon database returned both active boards for the linked owner. A temporary template board with three checklist groups was read back inside a transaction. After rollback the temporary board was absent and the original board count was unchanged. In local PostgreSQL, a forced child failure left no board and two concurrent submissions using one request ID returned the same board. [Rendering tests](apps/app/app/%28workspace%29/c/_components/card-rich-text.test.tsx) verify safe formatted text and link handling.

### 2.7 — Creation method selection

- [x] Offer manual creation from the existing menu.
- [x] Add the AI planning choice.
- [x] Add the Markdown connection choice.
- [x] Explain why an unavailable method is disabled.
- [x] Disable local-file actions on hosted deployments.
- [x] Show a distinct icon for each option.
- [x] Describe each option in plain language.
- [x] Choose a method with the keyboard.
- [x] Use Back to return to the chooser.
- [x] Verify Cancel creates no board.
- [x] Return focus to the trigger after closing.
- [x] Check the chooser on a narrow screen.
- [x] Check the chooser on a large screen.

**Evidence.** Chromium exercised the chooser at 360 and 1380 pixels, including keyboard activation, Back, template selection, focus return and zero creation requests on Cancel. AI planning was disabled during the 2.7 check. Markdown opens the existing preview only in configured local development. Saving a connection starts in 4.3.

### 2.8 — Collapsible board lists

- [x] Collapse individual lists into narrow strips with a vertical title and live card count. Expand by click or keyboard.
- [x] Remember each list in the current browser across reloads. Keep the toggle usable when storage is blocked.
- [x] Reorder collapsed lists and move cards between expanded lists without changing other lists’ visibility.

**Evidence.** [Column tests](apps/app/app/%28workspace%29/b/_components/BoardList/board-column.test.tsx) cover independent toggles, focus, empty lists, updated cards and blocked storage. Chromium at 1366 and 390 pixels verified keyboard and pointer controls on a disposable board. Toggling sent no PATCH. Reload preserved both the collapsed list order and a card move between expanded lists.

## Phase 3 — AI-assisted software planning

Use the [planning requirements](PRD.md#9-ai-board-generation) and build on workspace ownership (1.1), named checklists (2.4), ordered creation (2.6) and the creation menu (2.7). Keep authorization, validation and writes in Nest for both approaches.

### 3.1 — Set up OpenAI and define the first assisted planning task

**3.1.1 — Inspect the [agent loop](Architecture.md#json-preview-and-the-agent-loop) before persistence.** The experiment used the TypeScript Agents SDK with one planner, GPT-6.2 Sol at medium reasoning and a generic methodology.

- [x] Run a real software brief and observe whether the agent requests the methodology.
- [x] Return validated questions or a plan as JSON without starting Nest or connecting to PostgreSQL.
- [x] Separate turn counts and tool names from the model's JSON response.
- [x] Exercise the human answer path, direct plan, skipped tool and invalid results with the SDK's scripted model.
- [x] Review which questions matter with the owner and supply their answers.
- [x] Inspect a real plan for scope, dependencies, task size and verifiable outcomes.
- [x] Review a sample checklist with the owner and record a working preference for task size.

**Evidence.** For “Build a personal finance app”, turn one requested `getDevelopmentMethodology`. Turn two asked about the initial goal, transaction input and platform. The run stopped for human input. Five [preview tests](apps/api/src/agents/board-planner/agent.spec.ts) passed. The Nest build packaged the guide. No board was created.

**Finance preview.** The owner selected monthly spending by category, manual entry and CSV import, and a web app with sign-in and cross-device sync. The follow-up run called the methodology tool once and returned a validated plan on its second turn. The local JSON contains four MVP lists and one deferred list, with 10 cards, 10 checklists and 32 tasks overall. The CLI ran without Nest or database access.

**Plan review.** The plan covers monthly spending by category, manual entry, CSV import and cross-device access. It puts transaction entry before reporting and reuses entry validation for imports. CSV column mapping and custom categories can wait. The release checklist combines checking logs for private data with restoring a backup. Each can pass or fail independently. Try separate checkboxes for those two outcomes and compare readability before changing the planner instructions.

**Owner decision — adaptive task size.** Keep simple features concise. For complex features such as saving transactions across devices, use the detailed example as a guide. Group independently verifiable tasks under relevant headings such as Database, API, Frontend and Verification. Omit groups that do not apply. This preference applies to AI-generated plans. Imported roadmaps retain their original structure.

**OpenAI setup.** Keep the key in the API workspace. Use synthetic prompts for live verification. Keep [routine tests](PRD.md#ai-testing) on mocked AI and search responses.

- [x] Save `OPEN_AI_KEY` (or `OPENAI_API_KEY`) in the approved, Git-ignored API environment file and verify that Nest can load it without logging it.
- [x] Bound the initial connectivity check and record the owner’s choice of no daily cap for their own account. Keep search off by default.
- [x] Run one approved, bounded Responses API request from Nest and verify the structured result and usage without creating a board.

**Setup evidence.** The owner supplied the key. The earlier Nest check returned a structured decision for a synthetic reading tracker within its $0.35 ceiling. The SDK preview separately confirmed Sol access. Billing balances and key-management settings were not inspected.

**Planning evaluation so far.**

- [x] Choose a software brief as an acceptance example.
- [x] Check structured output support.

**3.1.2 — Planner evaluation and selection** <a id="312--planner-evaluation-and-selection"></a>

If comparison resumes, compare the [Agents SDK planner](apps/api/src/agents/board-planner/agent.ts) using `gpt-6.2-sol` with the [NestJS planner](apps/api/src/planning/planner.ts) using `gpt-5.4-mini`. These configurations differ in both model and workflow. Record which combination works best for Trellix. Keep search off, evaluate drafts only and use synthetic data. Use a separate budget for opt-in live comparisons.

| Shared brief | Expected behavior |
| --- | --- |
| Build a personal finance app. | Ask only about choices that affect scope. Use the answers from 3.1.1. Plan entry before reporting and reuse validation for CSV import. |
| Build a single-user Next.js reading tracker with PostgreSQL. Add books, mark them read and show annual progress. Include tests. | Proceed directly. Organize features by delivery phase and give each one an observable outcome. |
| Plan three days in New York City for two adults who enjoy museums and street food. Group activities by day. | Organize by day, skip software methodology and avoid unverified hours or prices. |

- [x] Run the existing mocked tests for both planners.
- [x] Validate the saved finance questions and board against the current [schemas](apps/api/src/agents/board-planner/schema.ts).
- [x] Update the shared [methodology](apps/api/src/agents/board-planner/methodology.md) with the adaptive task sizing agreed in 3.1.1. Use the same version for both planners.
- [x] Verify that a missing API key prevents a provider request from the Nest planner.

**Earlier decision.** The first implementation used the Nest planner for direct creation. Feature 3.3 switched personal creation to the agent. The [planner tests](apps/api/src/planning/planner.spec.ts) verify the v2 guidance, one structured request with no tools and rejection before sending without a key. The [SDK preview](apps/api/src/agents/board-planner/agent.spec.ts) also reads v2. The remaining comparison is [deferred](#to-do-later).

**Baseline.** `pnpm --filter api test board-planner/agent.spec.ts planner.spec.ts` passed all 12 mocked tests. The saved SDK finance example passed the question and board schemas with three questions, five lists, ten cards, ten checklists and 32 tasks. The two runs used four model turns, 3,058 input tokens and 1,849 output tokens. This example used the original methodology. The comparison with the NestJS planner remains open.

### 3.2 — Verify the approved planning workflow

After 3.3–3.6, use [mocked scenarios](PRD.md#ai-testing) to verify creation, cancellation, retries, invalid output, authorization, usage limits and recovery from failure.

### 3.3 — Prompt and clarification

The [board planner](apps/api/src/agents/board-planner/agent.ts) uses its [prompt](apps/api/src/agents/board-planner/prompt.md) to decide when to ask. Its [schema](apps/api/src/agents/board-planner/schema.ts) allows a complete plan immediately or one round of one or two questions. The dialog keeps the brief and answers until creation or dismissal.

- [x] Run the existing Agents SDK planner from the personal **Plan with AI** flow. Keep the software guide available as a tool.
- [x] Open a valid plan directly when the agent needs no clarification.
- [x] Pause before saving when the agent asks one shopping question or two workout questions.
- [x] Support a suggested choice, custom text and **Decide for me**. Require an answer for each question.
- [x] Preserve answers on failure. Clear them when editing the brief and allow cancellation without creation.
- [x] Reject more than two questions and any further round after answers. Save the validated board once on retry.
- [ ] Check that “Give me a shopping list” asks what to buy, “I need a workout” asks about goals and equipment, and “Plan five days of groceries for two vegetarians under $100” opens a board directly. Inspect the [OpenAI response logs](https://platform.openai.com/logs/responses) for the configured project.

**Evidence.** The API build copied the prompt and methodology unchanged beside the compiled agent. [Agent tests](apps/api/src/agents/board-planner/agent.spec.ts) cover tool use, the two-question limit and a plan-only follow-up. [Dialog tests](apps/app/__tests__/ai-board-creation.test.tsx) cover all answer types, editing, cancellation and retries. [PostgreSQL tests](apps/api/src/planning/planning.integration.spec.ts) verify that both SDK requests send `store: true`, no board is saved before answers, repeated questions are rejected and replay saves only one board. Chromium exercised a workout at 390 pixels, shopping at 1366 pixels and a direct plan at 1366 pixels through the SDK, Nest and disposable PostgreSQL. Each board reopened after reload. Simulated responses verified the flow. The live model's judgment remains unverified.

### 3.4 — Methodology and optional research

Software projects follow the selected methodology. [Optional research](PRD.md#96-web-search) uses only approved public context and links claims to sources. Search stays off until privacy and cost controls are verified.

### 3.5 — Validated generation and feedback

- [x] Open the AI dialog from the shared creation menu and submit a brief to the selected workspace.
- [x] Check ownership and the configured account before contacting the provider.
- [x] Validate the [generated structure](PRD.md#98-generated-board-structure) and save the entire ordered board in one transaction.
- [x] Keep the prompt on failure and reuse the request ID on retry. Reopen the saved board without another provider call.
- [x] Verify that malformed output and cancellation during saving leave no partial board.
- [x] Open the editable board and reload it on narrow and wide screens using a simulated provider.
- [x] Collect the brief and any follow-up answers in a full-screen overlay with editable examples and keyboard submission.
- [x] Stream actual progress into a waiting overlay. Show the current stage and completed steps, and allow cancellation.
- [x] Verify one real prompt on the configured account, then edit a card and reload.

**Live check on `e85b75e`.** One Rome weekend brief submitted through **Plan with AI** created exactly one editable board in the signed-in owner’s private workspace. The planner showed progress and opened the board with Board chat available. The saved board had five lists, ten cards and nine items across two checklists. The Pantheon card stayed complete after reload and stayed unchecked after restoring its original state and reloading again.

**Evidence.** [UI tests](apps/app/__tests__/ai-board-creation.test.tsx) cover the destination workspace, split stream events, keyboard submission, retry, navigation and cancellation. [PostgreSQL tests](apps/api/src/planning/planning.integration.spec.ts) cover ownership, ordering, editing, replay and rollback. Chromium at 390 and 1366 pixels verified Escape, focus return, one submission, board navigation and reload with a disposable user, simulated sign-in and provider, Nest and local PostgreSQL. No paid call or shared database write was part of these checks.

### 3.6 — Temporary refinement

[Initial-session edits](PRD.md#910-board-creation-and-refinement) affect only the generated board. Failed or stale changes preserve the last successful version. Dismissing the panel keeps the board editable.

- [x] Open [Board chat](apps/app/app/%28workspace%29/_components/planning/board-chat.tsx) on the newly created board. Allow minimizing, resuming and finishing.
- [x] Preview a request, discard it or apply the reviewed changes. Allow another edit on the updated board.
- [x] Reject stale revisions, unknown targets and unreviewed changes. Prevent duplicate writes on retry.
- [ ] Check a live Paris itinerary for distinct stop cards and useful booking or packing checklists. Request a Saturday museum, verify the preview, apply and reload.

**Evidence.** [UI tests](apps/app/__tests__/ai-board-creation.test.tsx) cover handoff, preview, discard, apply and finish. [PostgreSQL tests](apps/api/src/planning/planning.integration.spec.ts) cover ownership, stale edits and retries. Chromium at 390 and 1366 pixels exercised both overlays, added a museum and renamed the board in separate turns. Both edits survived reload. These checks used simulated provider responses and an isolated database. Live output quality remains unverified.

### 3.7 — Unsplash integration for board backgrounds

Personal **Plan with AI** boards get an automatic photo when the API has `UNSPLASH_ACCESS_KEY`. The [planner](apps/api/src/agents/board-planner/prompt.md) writes a short search phrase based on the finished board and any clarifications. For example, “Travel to Mars” could produce “mars red planet surface”. [Nest](apps/api/src/unsplash/background.ts) uses the first valid landscape from Unsplash.

- [x] Generate the search phrase with the final plan, without a predefined list or an extra OpenAI request.
- [x] Send only the validated phrase to Unsplash. Skip searches while waiting for answers, when reopening a saved request or when the phrase is unusable.
- [x] Save the photo with the board and notify Unsplash after the transaction commits. Keep the blue background if the key is missing or search fails.
- [x] Link the photographer and Unsplash on the board and its dashboard tile. Preserve the credit on reload.
- [x] Confirm a real agent choice and Unsplash photo together on the configured account.

**Live check.** The [Rome board](#35--validated-generation-and-feedback) retained its Unsplash background after reopening. Both photo covers loaded, and the board and cards showed photographer credits.

**Evidence.** A [scripted agent](apps/api/src/agents/board-planner/agent.spec.ts) returned “mars red planet surface” in one turn. The compiled API used that phrase in a live Unsplash search and received a landscape with photographer credit. A previous live search for “gym equipment” also returned a valid image URL, credit and tracking endpoint. [Search tests](apps/api/src/unsplash/background.spec.ts) cover validation, timeout and cancellation. [PostgreSQL tests](apps/api/src/planning/planning.integration.spec.ts) cover clarification, replay and fallback. Chromium at 390 and 1366 pixels verified persistence and [attribution](apps/app/app/%28workspace%29/_components/unsplash-credit.tsx) with simulated providers. Those checks used a scripted agent. The [live preview](#38--agent-selected-unsplash-card-covers) also returned a Paris background.

### 3.8 — Agent-selected Unsplash card covers

- [x] Have the [creation agent](apps/api/src/agents/board-planner/prompt.md) choose up to three visual highlights, including the option to leave every card plain. Use the same plan response.
- [x] Validate the search phrases, skip duplicate photos and keep the board usable if Unsplash fails.
- [x] Save selected photos with the cards. Track committed selections once and preserve manual replacements on retry.
- [x] Verify photographer credits in the list and open card, then remove a cover and reload.
- [x] Automate the Paris example with `pnpm test:ai-covers`. All 18 API checks, 13 frontend checks and the [Chromium test](apps/app/e2e/ai-covers/covers.check.ts) passed with simulated services. The browser verified the cruise photo, plain packing card, credits and removal across reloads.
- [x] Check a live Paris plan for relevant photos on individual stops and plain preparation cards.

**Evidence.** [Agent tests](apps/api/src/agents/board-planner/agent.spec.ts) cover selective searches and reject model-supplied image URLs. [Photo tests](apps/api/src/unsplash/background.spec.ts) cover limits, duplicates, unsafe inputs and partial failures. [PostgreSQL tests](apps/api/src/planning/planning.integration.spec.ts) verify the correct target even with duplicate titles, retry and rollback. With a scripted Paris plan and a disposable database, Chromium displayed three real Unsplash covers and a background after reload. All four tracking calls succeeded. The garden search returned nearby architecture, so individual matches can vary. Simulated photo responses covered mobile layout, credits on the board, modal and direct card page, and manual removal after reload.

**Merge verification.** Both TypeScript checks, 96 API tests, 139 frontend tests and the Chromium cover test passed together. The API tests used disposable PostgreSQL databases built from the previous main schema with the planning migration applied. A [regression test](apps/app/app/%28workspace%29/b/_components/BoardList/board-column.test.tsx) confirms a saved collapse preference cannot hide connected roadmap cards.

**Live preview.** `pnpm check:ai-covers:live` planned “A weekend trip to Paris for a family of four” in one model turn. Chromium loaded all four distinct photos. The background showed a Paris bridge at dusk. Three of 12 cards had covers showing the Eiffel Tower from Trocadéro, a Seine sightseeing boat and the Luxembourg Gardens. The garden photo emphasized the palace and grounds more than the requested fountain. All booking and packing cards stayed plain. The preview saved no board.

## Phase 4 — Visualize a Markdown roadmap in read-only mode

**MVP 1.** Connect one roadmap, work in Codex or Cursor, then click **Sync Roadmap** to see current focus and progress on the same board. Keep the file read-only in Trellix. Ordinary boards and one-time copies stay editable.

| Milestone | What to demonstrate |
| --- | --- |
| Already verified | 1.4 is live. The owner signed in and reopened both original boards. Local checks passed for 4.1–4.3, including paste, preview, editable import and connected board creation. |
| [4.3](#43--create-a-connected-board) and [4.4](#44--enforce-connected-editing-rules) | Create, reopen and protect a connected board on disposable data before personal use. |
| [5.1](#51--manual-synchronization) | Apply a clear change on request. Preserve the last good board on failure. |
| [6.1](#61--progress-calculations) and 6.2 | Show progress and explicit current focus. |
| [7.1](#71--integrated-regression-suite) and [7.2](#72--deployment-and-release-review) | Verify the [personal workflow](PRD.md#15-version-1-success-criteria), then use it before adding more features. |

The active source is `trellix-phase-3/Roadmap.md`, selected after the [earlier handoff](HANDOFF-4.3.md). Label connected content read-only and prevent independent card completion. Verify the board, card dialog and API on disposable data before personal use.

Map existing documents without AI under PRD §§10.1–10.7 and 10.12. Start 4.3 from the local preview. Require explicit confirmation, enforce workspace ownership and use the ordering and transaction rules in 2.6. For connected boards, save the mappings in the same transaction. Keep file access read-only and local. Verify the restrictions in 4.4 before using the feature on personal boards.

### 4.1 — Read-only access to one Markdown roadmap

#### Select one document

- [x] Compare the [four access options](Architecture.md#choosing-the-local-file-boundary).
- [x] Check picker availability in Chrome on localhost.
- [x] Check picker availability in Firefox on localhost.
- [x] Check picker availability in WebKit on localhost.
- [x] Require explicit selection of one Markdown document in the [read-only file reader](apps/app/lib/roadmaps/local-roadmap.ts).
- [x] Reject multiple selections before reading any bytes.
- [x] Bound the amount of data read for a preview.
- [x] Document what a future connection would store in Neon.
- [x] Define how a user renews permission.

#### Permission and recovery

- [x] Simulate cancelling the picker.
- [x] Simulate an initial permission denial.
- [x] Simulate revocation between reads.
- [x] Simulate a missing file after relocation.
- [x] Verify that selecting an identical copy yields a fresh preview.
- [x] Choose a disposable file through the native picker in a supported browser.
- [x] Verify that opening the document requests read permission only.
- [x] Revoke real browser access and verify the next read stops.
- [x] Move the file in the operating system and verify the old selection fails.
- [x] Reauthorize the relocated file through an explicit user action.

#### Earlier write experiment

- [x] Simulate an editor save before the final revision check.
- [x] Reproduce an intervening save lost during file replacement.
- [x] Detect an editor save after replacement but before read-back.
- [x] Test exclusive browser writers in Chrome's private origin storage.
- [x] Record where write-back must remain disabled.

#### Hosted restrictions

- [x] Reject local file access by default.
- [x] Reject a local opt-in on a hosted browser origin.
- [x] Reject a local opt-in in a production client build simulation.
- [x] Verify the test API in hosted mode returns 404 for preview requests.
- [x] Verify the test API in hosted mode returns 404 for connection requests.
- [x] Verify the test API in hosted mode returns 404 for sync requests.
- [x] Verify the test API in hosted mode returns 404 for checkbox requests.
- [x] Verify the test API in hosted mode returns 404 for confirmation requests.
- [x] Verify the deployed frontend cannot open a roadmap picker.
- [x] Verify the deployed API rejects local operations even with forged capability flags.

**Verification.** The [local file page](apps/app/app/roadmap-file/page.tsx) is opt-in and read-only. In a Chrome Dev guest window, the isolated component read a disposable file, stopped after revocation and required a fresh selection after relocation. The file stayed byte-for-byte identical. The existing hosted page and proposed API routes returned 404. The branch was tested locally without deploying. See [setup and observations](Architecture.md#file-access-experiment).

**Checks.** All 57 frontend tests and four API tests passed. Both type checks passed. The frontend production build passed with the local option set. Biome passed on the seven new source and test files. The existing card dialog still emits accessibility warnings. The build warned about browser data age and dependency resolution.

**Write-back remains deferred.** The [write experiment](apps/app/__tests__/roadmap-write-race.test.ts) lost an intervening edit even though the final read matched. See [5.3 in phase 7](#53--safe-completion-write-back).

### 4.2 — Parse and preview

#### Parse the fixtures

- [x] Parse [this roadmap](Roadmap.md) as a standalone fixture.
- [x] Parse the [PRD §10.3 example](PRD.md#103-supported-markdown-structure) separately.
- [x] Keep phases in document order.
- [x] Preserve feature numbers as strings so 0.10 stays distinct from 0.1.
- [x] Map each H4 group to its own checklist.
- [x] Put direct tasks in a default checklist.
- [x] Retain supporting prose.
- [x] Preserve links.
- [x] Identify the explicit current focus.
- [x] Retain empty phases.
- [x] Separate deferred work from active totals.

#### Verify the preview

- [x] Compare the detected title with the source heading.
- [x] Check the number of phases.
- [x] Check the number of feature cards.
- [x] Check the number of checklists.
- [x] Compare completed items with the source.
- [x] Compare the total number of active items with the source.
- [x] Ignore task syntax inside fenced code.
- [x] Report malformed headings.
- [x] Flag ambiguous duplicate entries.
- [x] Reject unsupported input.
- [x] Verify preview leaves the source bytes unchanged.
- [x] Verify preview creates no database records.

**Verification.** The [parser tests](apps/app/__tests__/parse-roadmap.test.ts) compare this roadmap with an independent count of its active tasks. At completion it had eight phases, 39 cards, 54 checklists and 107 completed tasks out of 501. The 32 deferred tasks were excluded. The separate PRD example produced one phase, two cards, three checklists and two completed tasks out of seven.

**Browser check.** A Chrome Dev guest session loaded the PRD sample through the native picker in the isolated preview component. The focused card opened with two exercise checklists. Expanding the second card showed direct tasks. The source bytes stayed unchanged. [Page tests](apps/app/__tests__/roadmap-file-page.test.tsx) verified refresh, clearing, warnings and zero preview fetches. No board was created. See [local setup](Architecture.md#file-access-experiment).

**Integration with 1.4.** In signed-in Chromium, a controlled picker handle supplied this document to the real development page. The preview showed eight phases, 39 cards and 54 checklists, with 1.4 open. Manual refresh reread the file and displayed a changed in-memory snapshot. Revocation stopped the next read. No preview requests or board inserts occurred. File bytes and modification time were unchanged. This supplements the earlier native picker check.

**4.2.1 — Try a one-time Markdown import for MVP 1.** Reuse the [existing parser](Architecture.md#parsing-and-identity) for both inputs.

**Owner decision — strict import.** Require the [supported Markdown structure](PRD.md#103-supported-markdown-structure) for MVP 1. Explain how to fix unsupported headings without guessing their meaning or calling AI.

**Owner decision — Kanban first.** Use a read-only Kanban board for the MVP 1 preview. Preserve document order and show each numbered feature in its phase. A switch between board and outline views can wait.

**Owner decision — roadmap cards.** Show the feature number, title, progress bar, percentage and completed task count out of the total. Only the [current focus](PRD.md#114-current-focus) card also shows the first unchecked task in document order. Keep ordinary boards unchanged.

- [x] Compare the parsed result of this file with the same text encoded as a paste in memory.
- [x] Check card progress across multiple checklists and verify a card without tasks shows an empty state.
- [x] Verify only the unique current focus card previews its first unchecked task. Omit the excerpt when the card is complete or focus is missing or ambiguous.
- [x] Verify the preview shows each phase as a list and each numbered feature as a card. Open a card and compare its checklists with the Markdown.
- [x] In the browser, paste this roadmap and choose it as a file separately. Verify identical lists, cards, checklists, focus and counts.
- [x] Change one checkbox in a copy and import it again. Verify the count changes by one without duplicating cards.
- [x] Reject invalid or oversized input with guidance and keep the last valid preview visible.
- [x] Try a mix of valid and unnumbered features. Identify the offending heading and show the expected format without silently dropping work.
- [x] Verify clearing the preview discards the snapshot and neither input calls the API, AI or database.
- [x] Review the preview workflow with the owner and decide which save options to support. The owner selected standalone import and connected boards. No board has been saved.

**Parser evidence.** In Node 24, the browser File API and a UTF-8 encoding of the same text produced identical results for this roadmap with no warnings. Changing one unchecked task in memory increased the completed count by one. The source file stayed unchanged.

**4.2.1 verification.** With local authentication and health test doubles, Chromium loaded this file and its pasted text on the [preview page](apps/app/app/roadmap-file/page.tsx). Both produced eight lists, 39 cards and 54 checklists. Changing one task in a copy increased the completed count by one without adding cards. The last valid board survived a malformed heading and an oversized file. Desktop and mobile checks covered card details and clearing. No preview requests or database access occurred. The [page tests](apps/app/__tests__/roadmap-file-page.test.tsx) also cover expired permissions, ambiguous focus and paste size. Frontend type checking, 101 frontend tests and six Playwright smoke tests passed.

**4.2.2 — Import Markdown as a standalone board.** A paste or one-time file selection can become an ordinary editable board under [PRD §7.4](PRD.md#74-import-markdown).

**Owner decision — To Do Later.** In MVP 1, append a final list for deferred work in both save modes. Each deferred group becomes a card with a checklist. Standalone imports are editable. Connected boards keep deferred work under Markdown control and exclude it from active progress.

- [x] Preview the import and require confirmation of the destination workspace before creating anything.
- [x] Limit Markdown paste and import to local development. Check owner access to the saved board through the API in hosted mode.
- [x] Compare the preview and saved board. Verify each deferred task appears once in the final list and a roadmap without deferred work has no extra list.
- [x] Preserve phase order, numbered features, descriptions, checklists and completion states.
- [x] Verify the saved board is editable and retains no file handle, source mapping or sync action.
- [x] Check retries, rollback on failure and rejection of a workspace belonging to another owner.

**4.2.2 verification.** Chromium and a local Nest API used this file, disposable PostgreSQL and test identities. The [preview and import](apps/app/app/roadmap-file/import-board-dialog.tsx) produced nine lists, 41 cards and 56 checklists. The saved order, task text and completion states matched the preview. To Do Later contained two cards and 39 tasks. Cancelling sent no create request. A card rename survived reload and the source file stayed unchanged. Concurrent retries created one board. A forced checklist item failure left no partial rows. The [import endpoint](apps/api/src/boards/roadmap-import.controller.ts) rejected unauthenticated requests and another owner's workspace. With the hosted API handler running locally, the owner could reopen the board, a second owner could not and import returned 404. Live deployment checks remain in [7.2](#72--deployment-and-release-review).

**Simplified MVP 1 documentation check.** The revised roadmap and PRD example passed all 52 tests across the parser, standalone import, local reader and preview page suites. The roadmap retains 39 numbered features and 54 active checklists. The two deferred groups stay outside active task totals. These checks cover the input documents and existing import behavior only.

### 4.3 — Create a connected board

Use one connected board per project with one active file. The [connection flow](PRD.md#105-connection-user-flow) starts in the existing local preview. Keep the [4.2.2 editable copy](PRD.md#74-import-markdown) available.

#### Confirm the reviewed file

- [x] Change the file after preview. Reread before creation, refresh the preview automatically and require fresh confirmation without losing the workspace or board name.
- [x] Offer **Use Markdown roadmap** from Create. Show both save choices for a rereadable file and only an editable copy for paste or a one-time selection.
- [x] Default the board name to the project heading. Allow edits, confirm the destination and explain what will be saved.

#### Create the board once

- [x] Save the ordered board, connection and mappings in one transaction for the authorized workspace. Reject another owner.
- [x] Race two confirmations and retry a lost response. Verify one board, and reject changed content under the same request ID.
- [x] Fail a child insert and verify no partial board or connection remains.

#### Recognize a known file

- [x] For the same known file in this workspace, offer **Open board** or **Cancel**.
- [x] Allow a distinct file with the same name or contents. Never use the heading or digest alone to identify a file.

#### Reopen the saved board

- [x] Remember the read-only handle locally in IndexedDB only after confirmation succeeds. Verify Cancel and editable import store no handle.
- [x] Display the filename in the header. Reload from the database without reading the file or syncing.
- [x] Verify denied permission or lost local storage leaves the saved board, comments and attachments intact. Restore access to the original file on request without creating a second board.

#### Verify the saved content

- [x] Compare ordered phases, numbered features, descriptions, named checklists and checkbox states with the preview. Verify unchanged source bytes.
- [x] Preserve the final To Do Later list in group order and exclude it from active totals.

#### Display tasks and subtasks

- [x] Show tasks and one level of collapsible subtasks in the same checklist. Count each checkbox independently, including parents.
- [x] Warn on deeper nesting and display it at level two. Preserve source order, original hierarchy in the mappings and every checkbox state.

**4.3 verification.** Chromium used a test identity, a browser file handle supplied by a test picker, local Next and Nest, and disposable PostgreSQL. The [save dialog](apps/app/app/roadmap-file/import-board-dialog.tsx) required a second confirmation after a change. Cancelling and saving an editable copy left IndexedDB empty. Reopening used zero file reads. A recognized handle opened the original board. After storage loss and denied access, confirming the original file restored access without changing the saved tasks, comment or attachment.

The active worktree roadmap produced nine ordered lists, 41 cards, 352 active tasks and 56 deferred tasks. The saved descriptions, checklist names, ordering, state and mappings matched the preview projection. The file bytes stayed unchanged. A three-level example retained its original parents and collapsed into two visible levels. [Database tests](apps/api/src/boards/roadmap-connection.spec.ts) verified ownership, racing requests, retry after a lost response, changed payload rejection, separate identities for identical files and rollback on child failure.

**Trial only.** Follow the [local setup](Architecture.md#connecting-a-roadmap-43) on isolated data. Connected content is read-only. Manual sync requires the [5.1 migration](apps/api/prisma/migrations/20270103000000_roadmap_sync/migration.sql).

### 4.4 — Enforce connected editing rules

#### Board and card dialog

- [x] Label connected content read-only. Disable mapped checkbox changes and independent card completion.
- [x] Prevent manual edits, moves, reordering, archiving and deletion of roadmap content.

#### API enforcement

- [x] Reject equivalent direct, nested and parent mutations, including cascades that would affect protected items.
- [x] Test missing credentials, a second owner and forged client permissions.

#### Existing functionality

- [x] Verify comments, attachments, board name and appearance remain usable on connected boards.
- [x] Verify ordinary boards and editable copies retain editing and drag and drop.

**4.4 verification.** Chromium opened a connected board, its card dialog and a direct card link using a local test identity and disposable PostgreSQL. Keyboard navigation, reload and a 360-pixel viewport showed the saved content. Dragging a connected card sent no write. Mapped checkboxes stayed disabled and subtasks could collapse. The owner renamed the board, changed its background and a card cover, viewed a saved comment and added a link attachment. On both an ordinary board and an editable copy, completing and reordering cards persisted after reload.

[Database tests](apps/api/src/boards/roadmap-connection.spec.ts) covered nested writes, moves, mixed edits, parent deletion and protections with the trial off. Local HTTP checks rejected missing credentials, a second owner and a forged edit flag. The saved board stayed unchanged after the rejected requests. Owner comments and link attachments succeeded. Ordinary board edits also passed on a database without the connection migration.

## Phase 5 — Manually sync changes from Markdown to Trellix

Use [one-way sync](PRD.md#108-manual-synchronization) on connected boards. The browser reads a single file only on request. Trellix never asks for write permission.

### 5.1 — Manual synchronization

#### Read on request

- [x] Edit the roadmap externally. Verify that the board changes only after **Sync Roadmap**.
- [x] If access was lost, request read permission or reselect and confirm the original file. Reconnecting alone leaves the board unchanged.

#### Apply clear changes

- [x] Match mapped content using stable IDs and unique feature numbers. Apply additions, clear text edits, same-number renames, checkbox changes and current focus together.
- [x] Preserve the board name, record IDs, comments, attachments and appearance. Verify repeated sync adds no duplicates.
- [x] Show a brief status, summary and last successful sync time.

#### Keep the last good board

- [x] Stop the whole sync on a removal, ambiguous match, stale revision or malformed file. Explain the affected item and how to retry.
- [x] Simulate cancellation, an unreadable file and a failed database write. Verify no partial changes, archival or data loss.

#### Verify one-way synchronization

- [x] Add a task, check and uncheck it externally, then sync after each edit. Verify the matching item, counts and unchanged source bytes after reload.
- [x] Test duplicate wording, concurrent edits and retry after failure with read permission alone.

**5.1 verification.** Chromium used a test picker with a real browser file handle, local Next and Nest, and disposable PostgreSQL. Opening and reloading the board performed zero file reads. External edits appeared only after **Sync Roadmap**. A rename, focus change and new task persisted. Checking and unchecking the new task showed 2/3, 3/3 and 2/3 with the same IDs after reload. The source bytes, board name, comment and attachment were preserved. Cancellation, denied access, reconnection, malformed input and a removal left the saved content unchanged. A separate sync applied the corrected file.

[Browser logic tests](apps/app/__tests__/sync-roadmap.test.ts) checked the final reread, error messages and read-only access. [Database tests](apps/api/src/boards/roadmap-connection.spec.ts) covered duplicate wording, shifted lines, owner data, concurrent requests, rollback and retry. Local HTTP checks rejected missing credentials, the wrong origin, another owner, forged fields and a stale revision. A copy of this worktree’s roadmap started with nine lists, 41 cards and 408 tasks. Adding, checking, unchecking and repeating a sync preserved all existing card and task IDs.

### 5.2 — Archive and reconcile removed content

Deferred. The [2.5 archive controls](#25--archive-and-restore-boundaries) remain available for ordinary boards. MVP 1 stops sync on removals.

## Phase 6 — Show roadmap progress

Use the last successful connection or sync. Reuse the [preview’s progress rules](PRD.md#11-progress-tracking).

### 6.1 — Progress calculations

#### Display progress

- [x] Show one overall progress bar, numeric phase counts and compact card progress. Derive card completion from all active tasks.
- [x] Exclude archived and deferred work. Count each active checkbox once regardless of indentation or collapsed state.

#### Verify counts

- [x] Check partially complete cards, independent parent and child states, empty checklists and a roadmap with zero tasks.
- [x] Compare totals before and after sync. A failed sync must leave progress unchanged.

**6.1 verification.** The [saved board tests](apps/app/__tests__/connected-progress.test.tsx) cover multiple checklists, independent parent and child states, archived cards and lists, deferred work, empty phases, zero tasks and rounding near 100%. [API tests](apps/api/src/boards/roadmap-connection.spec.ts) verify the saved phase and feature mappings.

Chromium used a test picker with a browser file handle, local Next and Nest, test authentication and disposable PostgreSQL. Collapsing subtasks and reloading after an external edit kept progress at 2/4 (50%). **Sync Roadmap** changed the total to 3/5 (60%), completed a feature at 3/3 and moved the summary focus from 1.1 to 2.1. Reload, repeat sync and a rejected removal (409) preserved 3/5 and the source bytes. The summary and cards fit at widths of 320, 390, 768 and 1366 pixels. A taskless board showed “No tasks”. A completion edit on an editable copy survived reload.

### 6.2 — Focus and filtering

Only current focus is in MVP 1. Filters are deferred.

- [x] Highlight the uniquely identified current feature and link to it. Show its first unchecked task in document order when present.
- [x] Verify missing or ambiguous focus highlights nothing and out-of-order completion never changes focus by itself.

**6.2 verification.** The [saved board tests](apps/app/__tests__/connected-progress.test.tsx) cover missing, unknown, duplicate, archived and deferred matches, taskless and completed features, nested tasks across checklists, keyboard focus and ordinary boards.

Chromium used a test picker, a browser file handle, test authentication, local Next and Nest and disposable PostgreSQL. At widths of 320, 390, 768 and 1366 pixels, Enter on the summary scrolled both axes to the last card in phase 6. Its title received focus and the excerpt cleared the floating navigation. Enter opened the card. Collapsing subtasks and pressing Escape left the nested excerpt intact. A direct visit also showed the task.

Manual sync advanced the excerpt from a nested task to its next sibling at 14/20. At 15/20 the excerpt disappeared and the completed feature stayed highlighted. Changing focus from 6.12 to 3.1 survived repeat sync, a rejected removal (409) and reload. Clearing focus removed the link and highlight. An editable copy saved a completion change independently. The source bytes matched each test input.

**Follow-up for 7.1.** Chromium intermittently reported different server and client Radix IDs for the file and profile controls on reload. The same warning reproduced on 6.1 (`5f9b98c`).

## Phase 7 — Verify MVP 1

Use [PRD §15](PRD.md#15-version-1-success-criteria) as the stopping point. The earlier write experiments are retained for reference.

### 5.3 — Safe completion write-back

Deferred. [4.1](#41--read-only-access-to-one-markdown-roadmap) demonstrated a lost editor save. Keep file writes disabled.

### 5.4 — Interrupted operation recovery

Deferred with 5.3. Database rollback and safe retries remain required for 4.3 and 5.1.

### 7.1 — Integrated regression suite

#### Ordinary boards

- [x] Verify manual and template creation, editing, drag and drop and reload on an ordinary board.
- [x] Verify paste and file import both produce an independent editable copy.

#### Connected workflow

- [x] Run the personal trial in Playwright with isolated data. Connect, open a card, edit the source externally, sync and reload with read access alone.
- [x] Verify progress, focus, comments and attachments survive sync, and that repeating the same sync changes nothing.

#### Recovery and ownership

- [x] Run the Vitest suites and two-owner integration checks. Verify access denial, safe retries, rollback and recovery after lost file access.
- [x] Verify a failed sync, including a removal, preserves the last good board and the source bytes.

#### Accessibility and layout

- [x] Check keyboard use, dialog focus, accessible names, status announcements, contrast, reduced motion and responsive layouts.

**7.1 verification.** [Run the isolated suite](Architecture.md#running-the-local-regression-suite-71) with `bash apps/app/e2e/roadmap-trial.sh`. The [Playwright tests](apps/app/e2e/roadmap.spec.ts) passed in Chromium with local Next and Nest, a temporary PostgreSQL cluster and two signed-in test owners. On a blank board, a card stayed checked after a drag into an empty list and reload. The Kanban template reopened with its starter cards. Paste and one-time file copies both retained independent edits.

**Connected trial.** An editor tab changed the PRD sample. The board stayed at 2/7 until sync, then showed 3/8 and focus 1.2. The added task, comment and link attachment survived. A repeat sync preserved every list and child record. Invalid Markdown and a rejected removal (409) left the saved board and source bytes intact. Simulated permission loss required selecting and confirming the original file. Restoring access left the board unchanged. The next explicit sync applied the corrected file at 4/8.

**Full roadmap.** A separate Chromium run used a browser-private copy of this file before the 7.1 checklist update. Changing one checkbox, adding a task and moving focus to 7.2 took it from 332/352 to 333/353 after sync and reload. Trellix never wrote to the copy.

**Accessibility.** At 320, 390, 768 and 1366 pixels, keyboard navigation reached the focused card and Escape returned to its title. After fixing the 6.2 Radix mismatch, the file and profile buttons referenced their open panels across reloads. Closing a failed sync returned focus to Sync Roadmap. Checked dialog names, focus, live sync and recovery messages and reduced motion. Measured contrast ratios of 9.71:1 on Sync Roadmap, 8.99:1 on the focus label and 3.81:1 for the checklist progress fill against its track.

**Checks.** Both workspace type checks, the Playwright spec type check, 125 frontend tests and 44 API tests passed. The [database cases](apps/api/src/boards/roadmap-connection.spec.ts) exercised concurrent confirmations, safe retries, stale revisions and rollback. HTTP checks returned 401 without authentication and 404 for another owner's board, card, comment write and sync. All six Chromium tests and the four existing Firefox and WebKit smoke checks passed. Next warned about browser data age and OpenTelemetry dependencies. Scoped Biome found only the two formatting issues already present in `profile-popup.tsx` and `styles.css` at `e208532`.

**Limits.** The picker, permission changes and identity provider were simulated. These checks used browser accessibility assertions and a link attachment. Native permission prompts, screen reader speech, hosted services and a personal project remain unverified in this run.

### 7.2 — Deployment and release review

#### Local startup

- [x] Provide and document a single `pnpm dev:trellix` command that starts only the frontend and API from the same checkout with matching local origins.
- [x] Verify both health checks and open the Markdown preview from the configured local site. Confirm the intended database before saving anything.

#### Build and data safety

- [x] Pass app and API type checks, agreed lint checks and clean builds. Record any unrelated baseline issues separately.
- [x] Rehearse the specific migration and rollback on disposable data. Verify existing boards and owner access survive.

#### Personal trial

- [x] Record evidence against [PRD §15](PRD.md#15-version-1-success-criteria) and update [Architecture.md](Architecture.md). Keep unverified items open.
- [ ] Use the workflow on a real project before selecting further enhancements.

#### Deployment checks

- [ ] Keep local and hosted results separate. Verify hosted deployments reject local file access, paste, import, connection and sync.
- [ ] Reopen a locally saved board as its owner on the hosted app. Verify editing restrictions and deny access to a second owner.
- [ ] Verify Google consent and callback with a disposable account and check production password recovery delivery.

**Local verification.** [`pnpm dev:trellix`](Architecture.md#local-startup-72) started just Next and Nest at 3025 and 3021. The default ports were busy and this checkout already had an active Next lock, so verification used a clean copy under `out/` with the branch changes, a temporary loopback PostgreSQL cluster and the 7.1 test issuer. Both health checks returned 200. The API allowed the exact frontend origin. Ctrl+C released both ports. Chromium previewed this file with 39 active cards, 54 checklists and focus 7.2 without saving.

**Personal setup.** A separate Neon development branch matched the existing schema before the upgrade and the current schema after both roadmap migrations. Board ownership and card counts were unchanged. Both health checks and the signed-out redirect to sign-in passed. Starting a second instance with either loopback port occupied stopped before launching any watchers. Owner sign-in and the native picker still need a personal trial.

**Build and regression checks.** Both type checks, scoped Biome, 125 frontend tests, 44 API tests, all six Chromium scenarios and four Firefox and WebKit smoke checks passed. An uncached Turbo build compiled schemas, API and app with fresh output. Next repeated the 7.1 browser-data and OpenTelemetry warnings. The nested test copy also triggered a multiple-lockfile warning. Four preview tests initially inherited the trial flag. They now set their own starting mode. An initial cold navigation timed out and an immediate repeat hit the API rate limit. The full suite passed on fresh services without changing limits.

**Combined local check on `e85b75e`.** Both type checks, 139 app tests, 96 API tests and six Chromium scenarios passed. A temporary extension of the [connected board test](apps/app/e2e/roadmap.spec.ts) used one workspace on disposable PostgreSQL with the MVP 1 schema and a configured personal owner. With a mocked model response, the owner created a board, edited a card, synced a separate read-only roadmap from 2/7 to 4/8 and reopened both with changes intact. A second owner could not read either board. Without an owner or budget, **Plan with AI** stayed disabled. The [live creation check](#35--validated-generation-and-feedback) subsequently passed. The personal Markdown trial remains open.

**[Migration and recovery](Architecture.md#migration-and-recovery-rehearsal-72).** Applied only 4.3 and 5.1 to two existing test boards. A separate restore matched all 20 original rows. Both owners retained access and cross-owner reads and edits failed before migration, after migration and after recovery.

**[PRD §15 evidence](Architecture.md#mvp-1-release-evidence-72).** Production builds running locally blocked Markdown operations and protected a locally synced board at 4/8 while allowing an ordinary board edit. The identity provider, file picker and permission changes were simulated. No hosted deployment, Google callback, production recovery email or personal trial was performed.

## To Do Later

Outside MVP 1. Exclude these tasks from active progress. Review them after personal use and get approval before starting any of them.

### Version 2 ideas from PRD §16

[Conversational refinement](#36--temporary-refinement) and [Unsplash card covers](#38--agent-selected-unsplash-card-covers) moved into Phase 3 for the initial creation session.

**Remaining V2 priorities in order**

- [ ] **Intelligent themes.** Derive board colors from the background photo while keeping text and controls readable.
- [ ] **Board memory.** Remember each board’s goal, constraints and decisions across sessions. Let users review, change or forget them.
- [ ] **What’s next?** Suggest one actionable task based on progress and dependencies, and explain why it comes first.

**Other V2 ideas**

- [ ] **Adaptive planning.** Suggest changes to upcoming work when tasks finish early, deadlines slip or priorities change.
- [ ] **Break down a card.** Turn a large task into a checklist or several smaller cards.
- [ ] **Board health check.** Flag missing steps, blockers and unrealistic deadlines.
- [ ] **AI progress summaries.** Summarize completed work, open tasks and upcoming milestones.
- [ ] **Import anything.** Turn a PDF, meeting transcript, screenshot or document into a board draft for review.
- [ ] **Multiple board views.** Switch between Kanban, timeline, calendar and hierarchical roadmap views of the same data.
- [ ] **Progress rings.** Show completion percentages on cards, lists and boards.
- [ ] **Milestone celebrations.** Add subtle animations for meaningful milestones and respect reduced-motion preferences.
- [ ] **Dependencies.** Connect related cards to show which tasks block others.

- [ ] 3.1.2 — Revisit the planner comparison only if needed. Use the shared briefs above, verify budget, timeout and tool failures, and compare clarification, task sizing, correctness, latency, usage and cost with an opt-in evaluation budget.
- [ ] 3.4 — Evaluate optional research with citations and privacy checks.
- [ ] 4.3 — Consider custom source labels, worktree switching and duplicate detection beyond known files.
- [ ] 5.1 — Compare revisions visually and resolve uncertain matches interactively.
- [ ] 5.2 — Review removals, archive safely and restore returning records with their IDs, comments and attachments.
- [ ] 5.3 — Prove safe conditional writes against external editors before allowing opt-in checkbox write-back. Preserve all unrelated bytes.
- [ ] 5.4 — Recover interrupted writes and lost acknowledgments without overwriting newer content or toggling twice.
- [ ] 6.2 — Filter completed phases, completed cards and partial work without changing totals.
- [ ] 7.2 — Verify hosted streaming separately from approved live AI evaluations.
- [ ] Generate board backgrounds with AI.
- [ ] Generate original illustrations for card covers with an image model.
- [ ] Generate stickers with AI.
- [ ] Keep a conversational assistant available on the board.
- [ ] For unsupported roadmaps, offer AI assistance only after the standard parser reports a problem. Ask before sending content and let the owner review the proposed conversion before accepting it.
- [ ] MVP 2 — Have local NestJS monitor the authorized roadmap and run the same one-way sync automatically. Keep ambiguous changes pending for review.
- [ ] Sync a connected roadmap when its board opens.
- [ ] Support bidirectional roadmap structure edits.
- [ ] Reorder connected content by drag and drop.
- [ ] Integrate with GitHub.
- [ ] Update progress from commits.
- [ ] Update progress from pull requests.
- [ ] Integrate directly with Obsidian.
- [ ] Add MCP integration.
- [ ] Evaluate hybrid Markdown support for Version 2. Allow one-time paste and file imports into editable boards in the hosted app while keeping file connections and sync local.
- [ ] Explore continuous local synchronization from a hosted deployment.
- [ ] Use multiple specialized AI agents.
- [ ] Add advanced project analytics.
- [ ] Allow editing methodology settings.
- [ ] Support multiple methodology profiles.
- [ ] Draft a PRD from a brief and clarifying answers for owner review.
- [ ] Turn an approved PRD into a proposed Roadmap.md and preview it through the same importer before accepting it.
- [ ] Generate an architecture document automatically.
- [ ] Export a board as a Markdown roadmap.

### Earlier ideas that need a separate scope decision

- [ ] 0.7 — Investigate full-repository lint performance and address unrelated formatting and import cleanup.
- [ ] 0.8 — Review [demo workspaces](Architecture.md#what-can-be-removed), consumers, deployments and [zone scripts](scripts/dev-zones.sh). Retire only approved groups and verify installation, builds, Storybook and tests.
- [ ] 0.9 — Check imports, aliases, scripts and external consumers before removing unused shared packages. Rebuild and test retained applications.
- [ ] 0.10 — Align remaining visible branding, template text and broader onboarding documentation.
- [ ] 1.2 — Plan backward-compatible backfills if a future upgrade needs to populate existing rows.
- [ ] 1.2 — Verify a fresh installation creates all tables and foreign keys from the checked-in migrations.

- [ ] Compare self-hosting on Neon if managed sign-in falls short.
- [ ] Invite users to a workspace.
- [ ] Assign workspace roles.
- [ ] Assign cards to users.
- [ ] Support shared editing.
- [ ] Publish real-time updates across sessions.
- [ ] Resolve conflicting edits across sessions.
- [ ] Move cards between boards.
- [ ] Expand attachment management.
- [ ] Add more board customization options.
- [ ] Evaluate plan limits.
- [ ] Evaluate billing.
