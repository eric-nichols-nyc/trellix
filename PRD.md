# Trellix product requirements

**Draft for review** · [Architecture](Architecture.md) · [Roadmap](Roadmap.md)

## Problem and audience

Developers turning a feature request into a plan need to decide what to build first, what information each task needs and how to tell when it is done. They also need to trust that the board and the card show the same work as it moves from backlog to review.

Trellix is extending an existing Kanban application into an AI-assisted software development planning and project management tool. The initial audience is a developer managing their own projects. Manual planning remains a complete workflow. The requirements below describe intended outcomes. The [roadmap](Roadmap.md) tracks progress.

## A complete user journey

An owner starts a board from the Kanban template, adds “Review launch copy” to **To Do** and attaches a link to the draft. They move the card to **Doing**, add a due date and leave a comment about the remaining work. Later they open the card from a saved link, mark it complete and return to the board. The card still belongs to **Doing** until the owner moves it. Its completion state, comment and attachment survive a reload.

## Requirements and acceptance criteria

| ID | User need | Acceptance criteria |
| --- | --- | --- |
| R1 | Start privately | After sign-in, a new owner reaches a default workspace. Delayed setup offers retry and sign-out. A signed-out visitor or another account cannot read, change or delete the owner's work through a page or a direct API request. |
| R2 | Organize projects | The owner can edit the workspace name and description, create a blank board with a background or instantiate a template, and find the board again by search or star. The creation destination is clear. Two boards made from the same template can be edited independently. |
| R3 | Plan the next action | The owner can create and rename lists, add several cards in sequence, reorder lists and move cards within or between lists on one board. A canceled drag changes nothing. After reload every moved card appears exactly once in the chosen position. |
| R4 | Trust card status | A title saved inline appears in card detail. Completion can be toggled in either view and reversed. Closing detail, opening a direct link and reloading all show the saved values. Completing a card leaves its list and archive state unchanged. |
| R5 | Keep context with the task | Descriptions preserve formatting. Due dates can be set and cleared. A saved comment appears once. Files and links open from detail and counts match the board. Changing a cover from an image to a color leaves one active cover. |
| R6 | Recover from a failed action | A rejected save shows an error and restores the last confirmed value or keeps a recoverable draft. Failure to reload an open board leaves its last usable contents visible. A retry does not create duplicate work. |
| R7 | Track smaller steps | **Proposed extension.** Adding, checking and removing checklist items persists across sessions. The board shows the same progress as the card. Checking every item leaves the card's own completion under the owner's control. |
| R8 | Get help planning software work | **Product direction.** The first assisted task still needs definition. Suggestions must stay within the owner's authorized context. Invalid output and service failures leave saved work intact. The owner can continue manually. |

### First assisted workflow to evaluate

One candidate is turning a short feature brief into a proposed set of cards with clear completion criteria. The developer could review, revise or discard the suggestions before saving. Compare this with creating cards from a reusable template. Decide which project information the assistant may use and what action authorizes a write before committing to the workflow.

### Interaction requirements

- A person using the keyboard can enter, save and cancel an edit, dismiss the active overlay and return to the initiating control. Controls inside a card should perform their action without accidentally opening or dragging the card.
- A direct card link provides a way back to its board. Opening a card from a board preserves the owner's place when the dialog closes.
- Distinguish a genuinely empty workspace from one that failed to load. Explain when a multi-step action completed only in part, so the owner can decide what to retry.

## How to judge success

These are proposed measures. Production baselines and numeric growth targets remain open.

| Measure | Definition | Evidence |
| --- | --- | --- |
| First-session activation | Share of newly provisioned owners who create a board and save their own first card in that session. Exclude template examples. | Observe onboarding sessions or instrument successful saves with privacy-preserving counts. |
| Time to first card | Median time from the first usable dashboard to the first owner-created card among activated owners. | Compare blank and template starts alongside activation to expose abandonment. |
| Saved-work consistency | Share of scripted edit and move cases where board, detail and reloaded data agree. | Require all release cases to pass, including failed requests and both board URL formats. |
| Account isolation | Count of successful unauthorized reads or writes in the two-account regression suite. | Require zero. Include direct requests and nested resources. |
| Planning effort | Time to produce an owner-approved plan for the same brief with assistance and with a template. | In a proposed evaluation, compare time alongside missing tasks and revisions so speed alone cannot determine success. |

## Boundaries and open decisions

This scope excludes shared editing, workspace invitations, real-time presence, billing enforcement and cross-board moves. The current members page, assignee fields and pricing copy do not establish those workflows.

Two decisions affect the next iteration. Should header creation default to the visible workspace or always ask for a destination? When copying a card fails after creation, should Trellix keep a recoverable partial copy or undo the entire operation? See [the proposed delivery sequence](Roadmap.md) for where these decisions matter.
