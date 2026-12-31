# Trellix API

Use this guide alongside the [root instructions](../../AGENTS.md). Paths are relative to `apps/api`.

## Locate the handler and its ownership check

Collection operations generally live with the child resource. The controller for a single record often has a different name. Filenames in this table are relative to the indicated directory.

| Directory | Collection controller | Individual controller |
| --- | --- | --- |
| `src/lists` | `board-lists.controller.ts` under a board | `lists.controller.ts` |
| `src/cards` | `list-cards.controller.ts` under a list, including bulk positions | `cards.controller.ts`, including attachments |
| `src/comments` | `card-comments.controller.ts` under a card | `comments.controller.ts` |
| `src/checklists` | `card-checklists.controller.ts` under a card | `checklists.controller.ts` |
| `src/checklists` | `checklist-items.controller.ts` under a checklist | `check-items.controller.ts` at `/checklist-items/:id` |

- **Workspaces.** `AuthGuard` protects the controller. Keep list, summary, detail, update and delete queries scoped to the local owner. A foreign workspace returns 404. The global guard handles throttling.
- **Boards.** `src/boards/boards.controller.ts` resolves a local user before calling the service. `findOneForUser` accepts a short link or ID. Update and delete use the primary ID. Prefer the scoped methods over similarly named unrestricted helpers in `src/boards/boards.service.ts`.
- **Cards.** `src/cards/cards.service.ts` matches the authenticated local ID through `board.userId`. Individual reads, updates, deletes and attachment lookups accept either card key. Use database IDs for nested comments and checklists.
- **Comments.** The authenticated local user ID scopes access through the card’s board and supplies the author ID.

## Change a request or response

1. For board creation, check both `src/boards/dto/create-board.dto.ts` and `src/boards/schemas/create-board.schema.ts`. The decorated parameter goes through global transformation and the route's Zod pipe. `src/common/pipes/zod-validation.pipe.ts` returns parsed data and reports the first issue with its path. Exercise the HTTP handler with valid, missing and extra fields. A schema-only test misses the global pipe.
2. For board edits, add editable scalar fields to `UpdateBoardDto` and `BOARD_UPDATE_KEYS` in [the Prisma mapper](src/boards/dto/update-board-dto-to-prisma.ts). Preserve explicit `false` and exclude functions and undefined values. Use [the mapper spec](src/boards/dto/update-board-dto-to-prisma.spec.ts) to test a transformed class instance.
3. Check which read must expose the result. `BoardsService.findAllByUserId` selects summaries of open boards. Board detail orders lists and cards by `pos`, selects comment author fields and includes attachment counts. `CardsService.findOneForUser` returns full ordered attachments, the board's lists, assignee and labels. Keep large relations and private user fields out of summary responses.
4. Assert the HTTP status and nested `response` in the error envelope. `src/all-exceptions.filter.ts` maps HTTP exceptions and Prisma validation failures (422). Other uncaught errors fall through to 500. Handle expected missing records explicitly when a route promises 404. A Prisma `findFirstOrThrow` alone does not establish that contract.

## Preserve multi-record behavior

- `BoardsService.createForUser` checks the workspace owner before resolving a template. Unknown templates return 400. Explicit background fields override corresponding template defaults. Keep board, list, card, checklist and item inserts together in `createBoardFromTemplate` and use its transaction client for card short-link lookups. Test creating the same template twice and rolling back a failed child insert.
- Compare `templateCardCoverRow`, `../../packages/schemas/src/card/create-card.schema.ts` and `applyCardCoverExclusivity` when changing covers. Ordinary creation rejects two cover types. PATCH clears the opposite type and prefers an image if both values are active. Test switching both ways and clearing a cover.
- `setListCardOrderForUser` writes active card positions in steps of 1,000. Require each active ID exactly once. A cross-list rebalance also includes the remaining source order. Verify both lists are open, owned and on the same board before moving one card in the transaction.

## External services and process lifecycle

- [Better Auth](docs/better-auth.md) uses the same Neon branch as Prisma. Verify tokens in `src/auth/auth.service.ts` and resolve the owner in `src/users/users.service.ts`. Test concurrent provisioning, inactive identities and refusal to link on email alone.
- Next.js forwards account deletion to `DELETE /api/users/me`. Verify that the managed identity and local data are removed atomically on a disposable fixture. Keep the old webhook route retired.
- `src/uploads/uploads.controller.ts` accepts a multipart `file` up to 5 MiB for images and returns upload metadata. Card attachments accept up to 25 MiB plus an optional display name. Verify card access and resolve the uploader before sending bytes to Cloudinary. Mock upload failure and a database failure after upload separately.
- Link attachments use `normalizeHttpUrl`, a hostname fallback for the name, `isUpload: false` and null file metadata. Both attachment paths append at the current maximum `pos` plus 65,536.
- `src/main.ts` shares `ensureApp()` between the local listener and Vercel handler. Keep common middleware inside `createApp()`. `VERCEL=1` skips local listening. When tests construct the application, close it so `src/prisma/prisma.service.ts` can disconnect Prisma and end its PostgreSQL pool.
