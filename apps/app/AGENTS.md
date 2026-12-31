# Trellix frontend

Use this guide alongside the [root instructions](../../AGENTS.md). Paths are relative to `apps/app`. Component paths starting with `w/`, `b/` or `c/` are under `app/(workspace)/`.

## Workspace selection and board discovery

- Use `lib/workspaces/workspace-routing.ts` to build and resolve workspace URLs. `workspaceUrlSegment` prefers a nonblank short link and falls back to the ID. If adding a static page under `/w`, check the reserved segments in `workspaceSegmentFromPathname` so the navigation does not interpret the page name as a workspace.
- Test with two workspaces. `app/(workspace)/layout.tsx` passes the **first** workspace ID to `GlobalHeader`. The dashboard in `w/_components/workspace-dashboard/workspace-boards-dashboard.tsx` filters boards by the **selected** workspace ID. Check the actual `workspaceId` sent from each creation entry point while viewing the second workspace.
- For workspace profile edits, start in that dashboard's save handler. Clearing the description sends `null` and a successful save refreshes the route. Check the displayed name and description again after navigating away and back.
- An empty grid can mean a failed `getMyBoards` call. Inspect the server fetch before debugging client filtering. The shell supplies board summaries to search and the switcher. Use the accessors in `lib/boards/board-list-utils.ts` for those loosely typed records.
- When a board changes, check its tile, search result and open board separately. `queries/use-update-board-starred.ts` refreshes server-rendered summaries on settlement. `queries/use-update-board.ts` does not. For visual differences, compare the preview fallback rules in `lib/boards/board-list-utils.ts` with `lib/board/get-board-background-style.ts`.

## Creating a board

Both flows use `lib/api/boards/create-board-client.ts`. It sends the Zod union's **parsed** payload. Add new inputs to the relevant branch or they can disappear before the request.

| Flow | Where to change it | What to preserve |
| --- | --- | --- |
| Blank board | `w/_components/create-board-popover/create-board-form.tsx` calls `createBoardClient` directly. | Require a workspace, a trimmed title and a color or photo. Keep submit disabled while saving. |
| Template | `w/_components/TemplateGallery/template-gallery.tsx` uses `queries/use-board-templates.ts` and `queries/use-create-board-mutation.ts`. | Wait for the Better Auth session to load and sign in before fetching. Send `templateId` with the name and workspace. |

The response parser requires a UUID even when a short link is present. Navigate with the encoded returned `boardKey`. Exercise header creation, the empty workspace and the existing board grid as applicable. Check that a rejected request leaves a usable form and that retry creates one board.

## Board interactions and overlays

- In `b/_components/board-page-content.tsx`, render existing data before handling errors. A failed background refetch can leave both usable data and an error. Test a failed refetch separately from a failed first load.
- Quick add inserts a temporary card with a `temp-` ID and an empty short link. Keep follow-up writes away from temporary IDs. In `b/_components/CardQuickAdd/card-quick-add-form.tsx`, successful creation clears the title and restores focus after the pending state clears. Try adding two cards in succession with the keyboard.
- For a new control inside `ListCard`, check both `handleSurfaceClick` and pointer-down propagation. Clicking the control should run its own action without opening the card or starting a drag. Confirm that the rest of the card still supports both interactions.
- For multi-screen menus, use `components/stacked-popover/stacked-popover.tsx`. Test Back, close and reopen. For separately portaled panels, check `hooks/use-click-outside.ts`. It listens during capture, so pass the trigger in `ignoreRefs` when it must count as inside.
- `b/_components/CardEditorPopover/card-editor-popover.tsx` explicitly recognizes date, cover and copy panels in `onInteractOutside`. Include new child portals in that decision. Use `lib/ui/portal-panel-viewport.ts` for positioning and check the measured panel near viewport edges after scrolling or resizing.

## Card detail and multi-step saves

- TinyMCE produces HTML. In `c/_components/Comments/card-back-comments.tsx`, preserve the meaningful-content check and deduplication by comment ID. `queries/use-create-card-comment.ts` also refreshes server data. Verify that a posted comment appears once after refresh and an empty formatted draft cannot be submitted. Review HTML safety separately from empty-content checks.
- `CardBackChecklist` currently handles item edits in local state. Verify persistence by reopening the card after a reload. Copying a card uses a different path. `b/_components/CopyCardPopover/copy-card-popover.tsx` creates the card first, then posts selected checklists and items sequentially. A failed copy can leave a partial result.
- `queries/use-upload-card-cover.ts` uploads the image before saving `secureUrl` to the card. Simulate failure of the second request. For attachments, check the detail rows and the board's `_count.attachments` badge together.

## Regression tests

Use [the create-card test](queries/use-create-card.test.tsx) for isolated query clients, mocked authentication and deferred requests that let assertions run while a save is pending. For interaction tests, start with the adjacent `ListCard`, `CardQuickAdd` or `CardBack` tests. `vitest.setup.ts` stubs `ResizeObserver`, so verify real layout, scrolling and focus in a browser.
