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

- **Workspaces.** The global guard in `src/app.module.ts` handles throttling. In `src/workspaces/workspaces.controller.ts`, `findAll`, `findOne` and `remove` currently lack the Clerk guard used by `findMine`, `create` and `update`. Treat this as a coverage gap. Follow `findByOwnerId` and `updateForOwner` for owner-scoped access.
- **Boards.** `src/boards/boards.controller.ts` resolves a local user before calling the service. `findOneForUser` accepts a short link or ID. Update and delete use the primary ID. Prefer the scoped methods over similarly named unrestricted helpers in `src/boards/boards.service.ts`.
- **Cards.** `src/cards/cards.service.ts` matches the Clerk subject through `board.user`. Individual reads, updates, deletes and attachment lookups accept either card key. Use database IDs for nested comments and checklists.
- **Comments.** `src/comments/card-comments.controller.ts` passes both identities into creation. The Clerk subject establishes access through the card's board. The local user ID becomes the author. Derive both from the session.

## Change a request or response

1. For board creation, check both `src/boards/dto/create-board.dto.ts` and `src/boards/schemas/create-board.schema.ts`. The decorated parameter goes through global transformation and the route's Zod pipe. `src/common/pipes/zod-validation.pipe.ts` returns parsed data and reports the first issue with its path. Exercise the HTTP handler with valid, missing and extra fields. A schema-only test misses the global pipe.
2. For board edits, add editable scalar fields to `UpdateBoardDto` and `BOARD_UPDATE_KEYS` in [the Prisma mapper](src/boards/dto/update-board-dto-to-prisma.ts). Preserve explicit `false` and exclude functions and undefined values. Use [the mapper spec](src/boards/dto/update-board-dto-to-prisma.spec.ts) to test a transformed class instance.
3. Check which read must expose the result. `BoardsService.findAllByUserId` selects summaries of open boards. Board detail orders lists and cards by `pos`, selects comment author fields and includes attachment counts. `CardsService.findOneForUser` returns full ordered attachments, the board's lists, assignee and labels. Keep large relations and private user fields out of summary responses.
4. Assert the HTTP status and nested `response` in the error envelope. `src/all-exceptions.filter.ts` maps HTTP exceptions and Prisma validation failures (422). Other uncaught errors fall through to 500. Handle expected missing records explicitly when a route promises 404. A Prisma `findFirstOrThrow` alone does not establish that contract.

## Preserve multi-record behavior

- `BoardsService.createForUser` checks the workspace owner before resolving a template. Unknown templates return 400. Explicit background fields override corresponding template defaults. Keep board, list and card inserts together in `createBoardFromTemplate` and use its transaction client for card short-link lookups. Test creating the same template twice and rolling back a failed child insert.
- Compare `templateCardCoverRow`, `src/cards/schemas/create-card.schema.ts` and `applyCardCoverExclusivity` when changing covers. Ordinary creation rejects two cover types. PATCH clears the opposite type and prefers an image if both values are active. Test switching both ways and clearing a cover.
- `setListCardOrderForUser` writes positions in steps of 1,000 in one transaction. Test a repeated ID replacing another ID while retaining the correct array length. Length and membership checks alone cannot prove every card occurs once.

## External services and process lifecycle

- In `src/webhooks/webhooks.controller.ts`, `user.created` and `user.updated` carry user data directly. `session.created` needs an embedded `data.user`. A verified but ignored event can return `synced: false`. In `src/webhooks/webhooks.service.ts`, test repeated and concurrent delivery because the workspace lookup and creation are separate operations.
- Distinguish account removal paths. `DELETE /api/users/me` in `src/app.controller.ts` removes the local record. The Next.js account route deletes the Clerk identity. A subsequent `user.deleted` webhook can find zero local rows on replay.
- `src/uploads/uploads.controller.ts` accepts a multipart `file` up to 5 MiB for images and returns upload metadata. Card attachments accept up to 25 MiB plus an optional display name. Verify card access and resolve the uploader before sending bytes to Cloudinary. Mock upload failure and a database failure after upload separately.
- Link attachments use `normalizeHttpUrl`, a hostname fallback for the name, `isUpload: false` and null file metadata. Both attachment paths append at the current maximum `pos` plus 65,536.
- `src/main.ts` shares `ensureApp()` between the local listener and Vercel handler. Keep common middleware inside `createApp()`. `VERCEL=1` skips local listening. When tests construct the application, close it so `src/prisma/prisma.service.ts` can disconnect Prisma and end its PostgreSQL pool.
