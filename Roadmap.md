# Trellix development roadmap

[Product requirements](PRD.md) · [Technical decisions and evidence](Architecture.md) · [Working agreement](AGENTS.md)

Check off each task when you can demonstrate its outcome. Keep feature numbers stable when priorities change. An open task may describe existing behavior that still needs verification. Earlier results apply to the revision tested.

## Current Focus

**Current focus — 4.3 Create a connected board**

**Next in [4.3](#43--create-a-connected-board).** Start from the read-only preview, confirm the document revision and destination workspace, then save the board and its source mappings together. Phase 2 verified the ordinary board behavior needed for this step. No file write access is needed.

**Personal learning project.** Optimize for one owner using the existing Neon database. Test the workflow on a sample board and check that existing boards still open. For schema changes, review the specific migration and have a recovery path before changing stored records. Rebuilding the database from scratch can wait.

**Completed.** [1.4 — Switch from Clerk to Better Auth](#14--switch-from-clerk-to-better-auth) is live. The owner signed in with Google twice and reopened both original boards. Features 4.1 and 4.2 remain complete.

**First milestone.** Select a Markdown file and view it as a Kanban board. Edit tasks in Obsidian, Codex or another editor. Choose **Sync Roadmap** in Trellix to refresh the board and progress. Trellix only reads the file during this milestone.

**Work order.** Complete 4.3 and protect mapped content in 4.4 before using real roadmaps. Manual sync in phase 5 and progress views in phase 6 come before AI planning and [checkbox write-back](#53--safe-completion-write-back).

## Phase 0 — Application modernization and audit

Establish what works before changing the product. Depends on the existing checkout and toolchain. Exit when the retained applications have reproducible builds, actionable checks, a tested public entry point and explicit decisions on example workspaces. Workspace ownership can be addressed before the remaining cleanup tasks.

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

- [ ] Choose a stable assertion for the signed-out landing page.
- [ ] Match installed browser binaries to the Playwright version.
- [ ] Run the smoke test on `http://localhost:3005`.
- [ ] Verify the sign-in entry opens from the landing page.
- [ ] Repeat the smoke test on `http://127.0.0.1:3005`.
- [ ] Explain any difference between the two origins.

### 0.7 — Establish actionable lint checks

- [ ] Reproduce the [source snapshot lint results](Architecture.md#verification-record) with the installed toolchain.
- [ ] Identify why full scans take longer than source-only checks.
- [ ] Resolve correctness findings in focused changes.
- [ ] Resolve accessibility findings.
- [ ] Address formatting diagnostics.
- [ ] Resolve import ordering diagnostics.
- [ ] Verify a clean scan without disabling rules.

### 0.8 — Retire approved demo workspaces

- [ ] Identify consumers of each [cleanup candidate](Architecture.md#what-can-be-removed).
- [ ] Confirm who owns each deployment.
- [ ] Record which demo workspaces can be retired.
- [ ] Decide which [zone scripts](scripts/dev-zones.sh) to keep.
- [ ] Record the decision on obsolete migration commands.

#### Repeat for each approved group

- [ ] Remove only the approved workspaces.
- [ ] Update references to the removed workspaces.
- [ ] Refresh the lockfile in the same change.
- [ ] Verify a frozen install.
- [ ] Build the retained applications.
- [ ] Verify Storybook still runs.
- [ ] Run the affected tests before starting the next group.

### 0.9 — Review unused shared packages

Start after the demo workspace review in 0.8 and the SDK decision in 3.1.

- [ ] Check imports for each candidate package.
- [ ] Check TypeScript aliases for hidden dependencies.
- [ ] Check build scripts for package references.
- [ ] Confirm whether external consumers still use the package.
- [ ] Remove each approved group in its own change.
- [ ] Verify retained dependencies resolve.
- [ ] Rebuild the retained applications.

### 0.10 — Align visible branding and setup instructions

- [ ] Check for duplicate headers.
- [ ] Identify obsolete product labels.
- [ ] Compare template setup text with the actual onboarding flow.
- [ ] Check documented environment variables against the application.
- [ ] Verify the signed-out page.
- [ ] Verify the workspace page.
- [ ] Navigate the header using only the keyboard.
- [ ] Run a fresh local setup using only documented variable names.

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

Preserve ordinary boards while adding connected and AI-assisted creation. Keep private operations scoped to the owner. Verify creation, editing, ordering, multiple checklists and failure recovery in API and browser tests under PRD §§5, 7, 12 and 14.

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

These checks cover ordinary cards. Connected items will follow the read-only rules in 4.4.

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

**Evidence.** Chromium exercised the chooser at 360 and 1380 pixels, including keyboard activation, Back, template selection, focus return and zero creation requests on Cancel. AI planning is disabled pending phase 3. Markdown opens the existing preview only in configured local development. Saving a connection starts in 4.3.

## Phase 3 — AI-assisted software planning

Deliver ordinary editable boards from natural language under PRD §9. Depends on 1.1, 2.4, 2.6 and 2.7 for integration. The SDK evaluation can start after audit review. Exit when 3.2 passes against the finished flow. No roadmap file access is needed.

### 3.1 — Define the first assisted planning task

- [ ] Choose a software brief as an acceptance example.
- [ ] Choose a general-purpose planning request.
- [ ] Use a reusable template as the comparison baseline.
- [ ] Evaluate a single TypeScript agent against that baseline.
- [ ] Evaluate the existing AI wrapper.
- [ ] Evaluate direct API calls.
- [ ] Verify server runtime compatibility.
- [ ] Check structured output support.
- [ ] Check tool limits.
- [ ] Verify citation handling.
- [ ] Confirm streamed events reach the client.
- [ ] Agree on the context the model may receive.
- [ ] Set a cost ceiling.
- [ ] Define how to judge plan quality.

### 3.2 — Verify the approved planning workflow

This acceptance feature follows 3.3–3.6 and preserves its original number.

#### Acceptance with mocked AI and search

- [ ] Create a board from a detailed prompt.
- [ ] Create a board after clarifying an ambiguous request.
- [ ] Verify navigation to the generated board.
- [ ] Edit a generated card.
- [ ] Compare task quality against the manual baseline.
- [ ] Compare planning effort against the manual baseline.

#### Failure cases

- [ ] Reject invalid output before creating a board.
- [ ] Reject an unauthorized request.
- [ ] Handle an exhausted quota.
- [ ] Recover from a timeout.
- [ ] Cancel generation without leaving a partial board.
- [ ] Submit twice and verify only one board exists.
- [ ] Keep prior content when refinement fails.
- [ ] Verify manual planning remains available after an AI failure.

### 3.3 — Prompt and clarification

- [ ] Show the full-screen greeting.
- [ ] Let users edit an example before submitting.
- [ ] Support multiline prompts.
- [ ] Allow cancellation without creating a board.
- [ ] Ask at most three relevant questions in one round.
- [ ] Offer answer choices.
- [ ] Accept a custom answer.
- [ ] Provide a Decide for me option.
- [ ] Skip clarification for a detailed prompt.
- [ ] Preserve entered text on retry.
- [ ] Reject a second clarification round.

### 3.4 — Methodology and optional research

- [ ] Load the methodology Markdown for software prompts.
- [ ] Check that an ordinary request skips software methodology.
- [ ] Verify a current-information request can trigger bounded research.
- [ ] Skip web research when it would add no value.
- [ ] Keep source citations clickable.
- [ ] Verify untrusted search results cannot override planning instructions.
- [ ] Check outgoing requests for private roadmap data.

### 3.5 — Validated generation and feedback

- [ ] Stream activity as each step actually starts.
- [ ] Enforce the owner's budget.
- [ ] Validate the entire generated plan before persistence.
- [ ] Create one ordinary board through 2.6.
- [ ] Apply a default board color.
- [ ] Compare list order with the validated plan.
- [ ] Compare card order with the validated plan.
- [ ] Verify each checklist belongs to the intended card.
- [ ] Check the generated citations.
- [ ] Navigate directly to the new board.
- [ ] Keep private reasoning out of progress events.
- [ ] Keep secrets out of progress events.

### 3.6 — Temporary refinement

- [ ] Show the temporary refinement panel immediately after generation.
- [ ] Validate the proposed change before applying it.
- [ ] Restrict the change to the intended board.
- [ ] Reject an edit based on a stale revision.
- [ ] Verify Finish keeps the generated board.
- [ ] Dismiss the panel without losing the board.
- [ ] Preserve unrelated work when a change fails.

## Phase 4 — Visualize a Markdown roadmap in read-only mode

Map existing documents without AI under PRD §§10.1–10.7 and 10.12. Start 4.3 from the local preview. Require explicit confirmation, enforce workspace ownership and save the board and mappings together using the ordering and transaction rules in 2.6. Keep file access read-only and local. Verify the restrictions in 4.4 before using the feature on personal boards.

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

### 4.3 — Create a connected board

#### Confirm the connection

- [ ] Bind confirmation to the document revision shown in preview.
- [ ] Scope the connection to the selected workspace.
- [ ] Enforce one connection per document within that workspace.
- [ ] Save the mapping and board in a single transaction.
- [ ] Race two confirmations and verify only one connection exists.
- [ ] Repeat an import without duplicating the board.
- [ ] Reject a confirmation after the document changes.
- [ ] Force a child insert failure and check for partial records.
- [ ] Reject a connection request from a different owner.

#### Verify the read-only board

- [ ] Show each phase as a list in document order.
- [ ] Show each numbered feature as a card in its phase.
- [ ] Open a card to see its named checklists.
- [ ] Match each displayed checkbox to its saved Markdown state.
- [ ] Verify that creating the board leaves the file byte-for-byte unchanged.

### 4.4 — Enforce connected editing rules

- [ ] Label mapped checklists as read-only.
- [ ] Prevent toggling mapped checkboxes from the board.
- [ ] Prevent toggling mapped checkboxes from the card dialog.
- [ ] Protect mapped structure at every API entry point.
- [ ] Protect source-controlled progress at every API entry point.
- [ ] Disable drag operations on mapped content.
- [ ] Disable renaming mapped content.
- [ ] Disable deletion of mapped content.
- [ ] Disable independent completion of connected cards.
- [ ] Test direct mutation requests.
- [ ] Test actions on a parent that would change protected children.
- [ ] Test nested writes to protected records.
- [ ] Verify scoped comments remain usable.
- [ ] Verify scoped attachments remain usable.
- [ ] Preserve card metadata.
- [ ] Preserve board appearance.
- [ ] Verify standard boards remain fully editable.

## Phase 5 — Manually sync changes from Markdown to Trellix

After phase 4 and feature 2.5, implement one-way sync under [PRD §10.8](PRD.md#108-manual-synchronization) and §§10.10–10.13. Sync updates the stored board from the source file. It never edits that file or requests write permission.

### 5.1 — Manual synchronization

- [ ] Add a **Sync Roadmap** action to connected boards.
- [ ] Explain how to edit the source file and refresh with Sync Roadmap.
- [ ] Keep the last saved board snapshot when reopening a board.
- [ ] Read the latest authorized file only on explicit Sync.
- [ ] Show when a sync is in progress.
- [ ] Match existing document elements to their saved IDs.
- [ ] Preview the proposed changes.
- [ ] Flag ambiguous matches for review.
- [ ] Apply the validated changes once.
- [ ] Preserve Trellix-specific metadata during sync.
- [ ] Keep the last good snapshot if parsing fails.
- [ ] Offer a retry after a failed sync.
- [ ] Display the last successful sync time.
- [ ] Mark the snapshot stale when the source is unavailable.

#### Verify one-way synchronization

- [ ] Edit a task in an external editor and confirm the board stays unchanged until Sync.
- [ ] Run Sync Roadmap and verify the edited task appears.
- [ ] Check an item in Markdown and verify Sync displays it as complete.
- [ ] Uncheck the same item in Markdown and verify Sync displays it as open.
- [ ] Verify Sync works with read permission alone.
- [ ] Compare the source bytes immediately before and after Sync.
- [ ] Repeat an unchanged sync without creating duplicates.
- [ ] Verify a rename retains identity when the match is clear.
- [ ] Verify a moved item retains identity.
- [ ] Test duplicate task wording.
- [ ] Import a new item once.

### 5.2 — Archive and reconcile removed content

- [ ] Archive removals only after confirming a valid parse.
- [ ] Keep metadata on archived records.
- [ ] Restore the original ID when a returning item can be matched reliably.
- [ ] Verify a missing file causes no archival.
- [ ] Verify a truncated file causes no mass archival.
- [ ] Verify an unreadable file causes no archival.
- [ ] Restore a returning item's attachments.
- [ ] Restore its comments.

## Phase 6 — Show roadmap progress

After 4.3 and 5.1, calculate progress from the last successful import or manual sync under PRD §11. The read-only milestone is complete when the board and progress match that snapshot regardless of filters. No write permission is needed.

### 6.1 — Progress calculations

- [ ] Derive card completion from active tasks.
- [ ] Show one overall progress bar.
- [ ] Show completed tasks over total tasks for each phase.
- [ ] Exclude archived tasks from progress.
- [ ] Exclude deferred tasks from progress.
- [ ] Verify totals for a partially completed card.
- [ ] Verify the count for an empty checklist.
- [ ] Handle a roadmap with zero tasks.
- [ ] Recalculate progress after sync.
- [ ] Verify an external checkbox edit changes progress only after Sync.

### 6.2 — Focus and filtering

- [ ] Highlight only an explicitly matched focus.
- [ ] Open the focused card from the focus link.
- [ ] Handle a missing focus without guessing.
- [ ] Hide completed cards.
- [ ] Hide completed phases.
- [ ] Identify partially completed features.
- [ ] Restore all content by clearing filters.
- [ ] Verify out-of-order completion does not move focus.
- [ ] Confirm filters leave source bytes unchanged.
- [ ] Confirm filters leave the overall denominator unchanged.

## Phase 7 — Add safe checkbox write-back and verify Version 1

Start after the read-only milestone. Features 5.3 and 5.4 keep their original IDs. [PRD §10.9](PRD.md#109-completion-updates) still applies to the full Version 1 release. Keep write-back disabled wherever an external edit could be lost. Manual sync must continue to work independently.

### 5.3 — Safe completion write-back

- [ ] Demonstrate a safe conditional write against an independent editor on disposable files.
- [ ] Keep unsupported environments in read-only mode.
- [ ] Request separate write permission only when the user opts in.
- [ ] Verify declining write access leaves manual sync available.
- [ ] Reject a stale revision.
- [ ] Reject an ambiguous target.
- [ ] Reject an unauthorized write.
- [ ] Change only the selected checkbox marker.
- [ ] Verify the saved bytes before publishing completion.
- [ ] Recalculate progress after a confirmed toggle.

#### Compare bytes when checking and unchecking

- [ ] Preserve Unicode text.
- [ ] Preserve CRLF line endings.
- [ ] Preserve links.
- [ ] Preserve Markdown comments.
- [ ] Leave duplicate tasks untouched outside the selected item.

### 5.4 — Interrupted operation recovery

- [ ] Reconcile a pending write after restart.
- [ ] Recover from a lost acknowledgment.
- [ ] Offer an explicit recovery action.
- [ ] Show the last confirmed status until reconciliation completes.
- [ ] Simulate failure before file close.
- [ ] Simulate failure after file close.
- [ ] Simulate failure before database commit.
- [ ] Simulate failure after database commit.
- [ ] Replay the operation without toggling twice.
- [ ] Verify replay cannot overwrite a newer document.

### 7.1 — Integrated regression suite

Verify the retained baseline and both new workflows under PRD §§12–15. Record local and hosted results separately.

#### Workflow coverage

- [ ] Run the Vitest suites.
- [ ] Run owner-scoped database integration tests.
- [ ] Mock external AI services.
- [ ] Mock search results.
- [ ] Create a manual board in Playwright.
- [ ] Create an AI-assisted board in Playwright.
- [ ] Connect a Markdown roadmap in Playwright.
- [ ] Verify edits survive reload.
- [ ] Drag a card to a different list and check its saved position.
- [ ] Answer a clarification question before generation.
- [ ] Refine a generated board using natural language.
- [ ] Complete the read-only workflow in Playwright without granting write permission.
- [ ] Toggle a connected checklist item on a disposable file after 5.3 and 5.4 pass.
- [ ] Retry a failed operation without duplicating data.
- [ ] Run an explicit sync in the browser.
- [ ] Check progress with filters applied.

#### Accessibility and layout

- [ ] Complete the main workflows using only the keyboard.
- [ ] Check focus after opening and closing dialogs.
- [ ] Check accessible control labels.
- [ ] Verify status changes are announced.
- [ ] Check color contrast.
- [ ] Test reduced motion.
- [ ] Verify responsive layouts.
- [ ] Resolve dialog title warnings.
- [ ] Resolve dialog description warnings.

### 7.2 — Deployment and release review

- [ ] Complete Google consent and the callback with a disposable Google account.
- [ ] Verify production password recovery email delivery.
- [ ] Pass frontend type checking.
- [ ] Pass API type checking.
- [ ] Pass the agreed lint checks.
- [ ] Build the frontend from a clean checkout.
- [ ] Build the API from a clean checkout.
- [ ] Rehearse the migration on disposable data.
- [ ] Verify rollback preserves existing data.
- [ ] Test hosted streaming limits.
- [ ] Verify hosted deployments cannot enable local files.
- [ ] Run any approved live AI evaluation separately within its budget.
- [ ] Link the release evidence to each [PRD §15 success criterion](PRD.md#15-version-1-success-criteria).
- [ ] Update the technical decisions in [Architecture.md](Architecture.md).
- [ ] Record unresolved failures before declaring completion.

## To Do Later

These ideas remain outside Version 1. Exclude this section from active progress totals.

### Version 2 ideas from PRD §16

- [ ] Generate board backgrounds with AI.
- [ ] Generate card covers with AI.
- [ ] Generate stickers with AI.
- [ ] Keep a conversational assistant available on the board.
- [ ] Monitor the filesystem automatically.
- [ ] Sync a connected roadmap when its board opens.
- [ ] Support bidirectional roadmap structure edits.
- [ ] Reorder connected content by drag and drop.
- [ ] Integrate with GitHub.
- [ ] Update progress from commits.
- [ ] Update progress from pull requests.
- [ ] Integrate directly with Obsidian.
- [ ] Add MCP integration.
- [ ] Explore continuous local synchronization from a hosted deployment.
- [ ] Use multiple specialized AI agents.
- [ ] Add advanced project analytics.
- [ ] Allow editing methodology settings.
- [ ] Support multiple methodology profiles.
- [ ] Generate a PRD automatically.
- [ ] Generate an architecture document automatically.
- [ ] Export a board as a Markdown roadmap.

### Earlier ideas that need a separate scope decision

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
