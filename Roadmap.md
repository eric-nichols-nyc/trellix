# Trellix development roadmap

[Product requirements](PRD.md) · [Architecture](Architecture.md) · [Working agreement](AGENTS.md)

This is the single source of truth for development progress. Feature numbers are permanent references. A checked item records a verified outcome. An open item can describe existing behavior that still needs verification. The feature order below is proposed and can change with priorities.

## Current Focus

**Recommended next feature — 1.1 Workspace ownership.** The general workspace list, detail and delete handlers currently lack the owner checks used elsewhere. Start by defining which routes the product needs and writing an access test for each retained route.

## Phase 0 — Project documentation

### 0.1 Establish the development workflow

- [x] Link the product requirements, current architecture and roadmap from the root working agreement.
- [x] Document frontend and API conventions in their respective workspaces.
- [x] Verify local links, referenced source paths and the roadmap's feature numbering.

**Verification.** Checked all seven Markdown files for local link targets, path casing and whitespace. Matched filtered commands to workspace manifests, confirmed unique feature numbers and mapped all eight PRD requirements to roadmap work.

### 0.2 Align database tooling with Neon

- [x] Remove unused database CLI configuration and update editor guidance and documentation to reflect the current stack.
- [x] Verify that the local API still points to Neon and the Prisma configuration, schema and application dependencies are unchanged.

**Verification.** A repository scan found no remaining references to the retired provider. The local connection hostname matched Neon, and the tracked API, frontend, shared packages and lockfile had no changes.

### 0.3 Clean up generated files and empty placeholders

- [x] Remove Finder metadata, empty Qodo directories, the redundant public directory placeholder and saved Playwright results from the optimization example.
- [x] Verify the ignore rules with `git check-ignore --no-index`. All seven cleanup paths matched. An unrelated placeholder, a public asset and the Playwright test source remained visible to Git.

### 0.4 Upgrade Trellix to Node.js 24

- [x] Pin Node.js 24 in `.nvmrc` and the root, frontend and API manifests. Update the setup guides and retain pnpm 10.24.0 and the existing lockfile.
- [x] Verify both apps on Node.js 24.22.1. Both type checks, 28 frontend tests, 4 API tests and uncached production builds passed. The built API and frontend returned HTTP 200 from `/api/health` and `/api/backend-health` on localhost.

**Follow-up.** The frontend health check timed out when Next.js was served at `127.0.0.1`. The cause is unverified. Vercel deployment was outside this local upgrade.

## Phase 1 — Protect owner data and make setup reproducible

### 1.1 Workspace ownership · R1

- [ ] Document the intended access for general workspace listing, individual reads, deletion and `/mine`. Decide whether to retain or retire unused operations.
- [ ] Verify with isolated fixtures that each retained private route rejects requests without a session.
- [ ] Verify that a second owner cannot read or change another workspace or its boards. Confirm that denied deletion leaves every dependent record intact.
- [ ] Verify that the owner can still load the dashboard, edit the workspace profile and create a board. Cover allowed destructive behavior with disposable test fixtures only.

Start with the [workspace controller](apps/api/src/workspaces/workspaces.controller.ts) and [service](apps/api/src/workspaces/workspaces.service.ts). The [access gap](Architecture.md#identity-provisioning-and-access) matters because workspace deletion cascades into project data.

### 1.2 Repeatable database setup · R1

- [ ] Compare the migration history with the [current schema](apps/api/prisma/schema.prisma) and document a backward-compatible path for existing installations.
- [ ] Demonstrate setup on an empty disposable database and an upgrade on representative fixtures without losing existing boards or cards.

### 1.3 Account provisioning and recovery · R1, R6

- [ ] Verify initial setup, delayed webhook delivery, retry and sign-out with an isolated test account.
- [ ] Verify that duplicate and concurrent deliveries leave one default workspace for a new owner. Check that replaying an account deletion is safe.

### 1.4 Switch from Clerk to Better Auth · R1, R6

- [ ] Test Neon-managed Better Auth on Vercel with both Next.js and NestJS. Evaluate self-hosted Better Auth on Neon PostgreSQL if the managed option cannot support the required sign-in flows.
- [ ] Verify account ownership before linking a new identity to an existing `User.id`. Rehearse migration and rollback with two accounts and confirm each retains access only to its own data.
- [ ] Verify sign-up, sign-in, session restoration, sign-out, recovery and account deletion. Confirm concurrent first requests create exactly one default workspace without Clerk webhooks.
- [ ] Repeat the owner isolation checks from 1.1 for browser and server requests to NestJS. Retire Clerk dependencies, webhooks and credentials after verifying the migration.

## Phase 2 — Make the board reliable for daily planning

### 2.1 Consistent card edits · R4, R6

- [ ] Rename a card inline and verify the title in the dialog, at its direct URL and after reload.
- [ ] Toggle completion from each view on both UUID and short-link board routes. Confirm both views agree without a manual refresh.
- [ ] Simulate a rejected save and a failed background refetch separately. Verify rollback, draft recovery where applicable and continued access to the last loaded board.

### 2.2 Persistent ordering · R3, R6

- [ ] Verify same-list, empty-list and cross-list moves after reload, including a destination requiring position rebalancing.
- [ ] Verify that cancellation and failed saves leave the prior order intact. Reject duplicate or foreign card IDs without partially rewriting positions.

### 2.3 Board creation and discovery · R2, R6

- [ ] Agree on the header's default workspace and verify the destination from a second workspace for both blank and template boards.
- [ ] Verify template independence, starring and discovery. Distinguish a failed board fetch from an empty workspace.

### 2.4 Card context and recovery · R5, R6, R7

- [ ] Persist checklist edits and verify progress after reopening the card and reloading the board.
- [ ] Check formatting, comments, dates, covers, file and link attachments against the saved card and visible board badges.
- [ ] Decide how to recover partial copies and uploads. Demonstrate a failed second step and a retry without duplicate records.

## Phase 3 — AI-assisted software planning

### 3.1 Define the first assisted planning task · R8

- [ ] Select one developer planning task and agree on inputs, permitted project context, expected output, review behavior and success measures.
- [ ] Compare the proposed workflow with a deterministic alternative. Record the approved scope in [PRD.md](PRD.md) before implementation.

### 3.2 Verify the approved planning workflow · R8

- [ ] Demonstrate the approved workflow end to end with schema-validated output and owner-scoped actions.
- [ ] Use mocked responses to verify malformed suggestions, unauthorized targets and service failures leave existing work intact. Confirm manual planning remains available.

## To Do Later

These ideas need separate scope decisions before scheduling.

- Workspace invitations, roles, assignments and shared editing.
- Real-time updates and conflict handling across sessions.
- Cross-board moves, full attachment management and additional board customization.
- Plan limits and billing, if the product requires them.
