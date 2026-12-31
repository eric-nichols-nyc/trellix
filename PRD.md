# Trellix — Product Requirements Document

**MVP 1 · Personal roadmap tracking**

Version 1.0 · Draft

## 1. Product Overview

Use the existing Trellix board to follow one project's `Roadmap.md`.
The owner edits the file in Codex or Cursor. Trellix reads it on request.
The owner can see what changed, what is complete and where to resume work.

1. Open **Create → Use Markdown roadmap** in the local app.
2. Select a file, review the preview and create a connected board once.
3. Edit the roadmap in the repository.
4. Click **Sync Roadmap** on the same board to refresh its contents and progress.

The [release checklist](#15-version-1-success-criteria) defines when to stop.
Use Trellix on real projects before choosing the next enhancement.

## 2. Problem Statement

A long Markdown roadmap makes it hard to see unfinished work across phases.
The owner works out of order and wants a visual overview without maintaining
a second task list.

## 3. Product Goals

- Keep ordinary Kanban boards working as they do today.
- Show the existing roadmap accurately in the familiar board and card dialog.
- Refresh a connected board manually without changing the file or losing board data.
- Offer a one-time editable copy for projects that will be managed in Trellix.

## 4. Target Users

### Primary User

The owner maintains phased development roadmaps in Markdown and works
in an editor with a coding assistant. Only the roadmap file is required.

### Secondary Users

Existing users of ordinary boards retain their current workflows.
Broader planning and collaboration features can follow personal use.

## 5. Existing Application

Trellix is an existing monorepo containing a Next.js frontend,
NestJS backend and supporting packages.

The existing implementation must be audited before significant
architectural decisions are made.

Known or previously implemented capabilities include:

- Authentication.
- Board management.
- List management, including independently collapsible lists with visible titles and card counts.
- Card management.
- Drag-and-drop interactions.
- Card descriptions.
- Labels.
- Attachments.
- Comments.
- Checklists and checklist items.
- Card completion.
- Archiving.
- Board backgrounds.
- Card covers.

Verify each capability against the actual implementation.

Preserve existing functionality unless explicitly designated for
removal or replacement.

## 6. Application Modernization

Keep the audited Next.js, NestJS and PostgreSQL setup. Preserve existing
data and verify the affected workflows. Address compatibility, security
or reliability problems that block the release. Defer removing examples,
unused packages and broad branding changes.

### Requirements

Make local startup reproducible from one checkout. The planned
`pnpm dev:trellix` command should start just the frontend and API
with the configured local origins. Until delivered, use the
[two existing commands](AGENTS.md#set-up-and-run).

## 7. Board Creation

Keep ordinary boards and add one local Markdown entry point.

### 7.1 Create Manually

Preserve the existing manual board creation experience.

Users can create a standard board and manage its contents manually.

### 7.2 Generate with AI

The configured owner can [create an editable board from one prompt](#9-ai-board-generation).

### 7.3 Connect Markdown Roadmap

Create one board from a file the browser can read again. The board
retains its identity across manual syncs. Use the existing card dialog.

### 7.4 Import Markdown

Users paste Markdown or select a file, review the result and confirm
creation of a fully editable standard board in their workspace. The
import is a one-time copy. Later edits to the document or the board
are independent. Converting a standard board to a connected board
is outside MVP 1.

## 8. Board Creation User Flow

### 8.1 Creation Method Selection

Keep manual and template creation. **Use Markdown roadmap** opens the
existing preview. After review, offer **Create connected board** for
a file with reusable read access and **Create editable copy** for any
valid input. Pasting or selecting a one-time file only supports the copy.
Allow Back or Cancel without creating anything.

## 9. AI Board Generation

In the personal AI workflow, choose **Create → Plan with AI**, describe a
project and select **Create board**. Show the destination workspace and editable
examples. Explain that OpenAI receives the brief and any answers. When missing
information would materially change the board, the agent asks one or two
questions together. Offer choices, a custom answer and **Decide for me**.
Keep the brief available for editing and create nothing while awaiting answers.
A clear brief or an answered round goes straight to an editable board with
ordered lists, cards and checklists. For software projects,
keep simple tasks concise and group complex work by the steps needed to verify it.

Reject invalid output before saving. Preserve the brief on recoverable errors
and avoid duplicate boards on retry. Ordinary and Markdown boards remain
independent of AI setup. Show [live progress](#99-generation-feedback) during creation. Let users
[preview and apply changes](#910-board-creation-and-refinement) on the new
board during the initial session. Optional web research remains deferred.

## 10. Markdown Roadmap Integration

### 10.1 Overview

The Markdown file controls the connected board's structure and progress.
Trellix never requests write access. It uses the same deterministic parser
for a paste and a selected file. Preview stays in memory until cleared or
reloaded. Saving requires a separate confirmation.

Show phases, features, descriptions, checklists, focus and progress in
document order. Explain invalid headings with a line number and an example.
Keep the previous valid preview when input fails. Never send Markdown to AI.

### 10.2 Supported Project Documentation

The intended development workflow commonly includes:

- AGENTS.md
- PRD.md
- Architecture.md
- Roadmap.md

Only the roadmap document is required for MVP 1.

Supporting documents must not be required to establish a
roadmap connection.

### 10.3 Supported Markdown Structure

The supported structure looks like this.

```markdown
# Project Roadmap

**Current focus — 1.1 Project Foundation**

## Phase 1 — Foundation

### 1.1 — Project Foundation

A brief description of the feature.

#### Exercise 1 — Environment Setup

- [x] Initialize the application.
- [x] Configure TypeScript.
- [ ] Configure automated testing.

#### Exercise 2 — Application Layout

- [ ] Create the application shell.
- [ ] Verify responsive behavior.

### 1.2 — Authentication

- [ ] Configure authentication.
- [ ] Verify protected routes.
```

The parser must also accommodate:

- Features without exercise headings.
- Multiple checklists within a feature.
- Completed and incomplete checklist items.
- Markdown links.
- Inline emphasis and code.
- Supporting descriptions.
- Empty or future phases.
- Deferred work.
- Existing feature numbering.
- Checklist items directly beneath feature headings.

Use representative real-world roadmap files when defining and
testing supported Markdown behavior.

Unsupported structures should produce understandable warnings
rather than silently discard important content.

### 10.4 Roadmap Mapping

| Markdown element | Trellix representation |
| --- | --- |
| Project heading | Initial board name, editable at confirmation and preserved on sync |
| Phase heading | List |
| Numbered feature | Card |
| Exercise heading | Checklist |
| Checkbox | Checklist item |
| Supporting prose | Card description where appropriate |
| Current focus | Highlighted card |
| Deferred work | Final To Do Later list with one card and checklist per deferred group |

Preserve feature numbering and ordering. Within a checklist show tasks
and one level of indented subtasks. Allow collapsing a parent without
changing progress. Each checkbox is independent, including the parent.
A label without a checkbox contributes nothing to completion.

For deeper nesting, warn once per affected group and display deeper tasks
at the second level in source order. Keep all checkboxes, their states and
the original hierarchy in connected mappings. Leave the file untouched.
Ordinary boards keep their existing editing controls.

When deferred work exists, show the final list in the preview and both
saved board types. Keep it editable on standalone boards. On connected
boards, apply the same source controls as for active lists. Exclude
deferred work from active counts and progress in the preview and on
connected boards.

Do not use AI to reinterpret or reorganize an existing roadmap.

### 10.5 Connection User Flow

1. Review the project heading, phase, card and task counts, and progress.
2. Confirm the workspace and board name, initially taken from the heading.
   Explain that the board content will be saved to the workspace database.
3. Reread the file before creation. If it changed, automatically refresh
   the preview, preserve the form choices and ask for confirmation again.
4. Save the board and its mappings together. Remember read access locally
   only after success. Reopening the board shows its last saved state.

Use one connected board per project and one active file per board. If the same file is already connected in
the workspace, offer **Open board** or **Cancel**. Different files may
share a title or identical content. Treat them independently. Selecting
a different Git branch never changes the source automatically.

### 10.6 Connected Board Behavior

In the existing header show the filename and **Sync Roadmap**. No separate
settings screen is needed. On the board and in the API, protect the mapped
lists, feature titles, descriptions, checklists, ordering and completion.
Prevent manual changes, moves, archiving and deletion of mapped content.
Keep the board name, appearance, comments and attachments under owner control.
Ordinary boards, including editable copies, keep their existing behavior.

### 10.7 Card Detail Experience

Use the existing card dialog. Show the feature number, title, description,
named checklists and a short read-only indication. Show checked states from
the last saved roadmap. The owner updates tasks in the editor.

### 10.8 Manual Synchronization

Only **Sync Roadmap** reads the file to update the board. Show progress
while syncing, then a short summary and the last successful sync time.
Apply clear additions, matched text and checkbox changes, unambiguous
same-number feature renames and the explicit current focus. Preserve
existing IDs, comments, attachments, appearance and the chosen board name.

If read permission or local browser data is lost, prompt for access or
reselection of the original file on Sync. Confirm the source with the owner.
Reconnecting restores access only. Keep the same board and require an
explicit sync to apply changes. Cancelling leaves everything as it was.

### 10.9 Completion Updates

MVP 1 reads completion from Markdown. Writing checkbox changes back to
the file and recovering interrupted writes are deferred (5.3 and 5.4).

### 10.10 Synchronization Integrity

Match unique feature numbers and tasks within their mapped checklist
and parent. Ignore checkbox state when matching a task. Never rely on
a line number or task text alone. Keep Trellix IDs out of Markdown.

Apply the complete validated revision or leave the saved board untouched.
For unreadable, malformed, stale or uncertain input, explain what prevented
sync and how to retry. Never claim the snapshot is current after failure.
Repeating an unchanged sync must leave IDs, counts and content unchanged.

### 10.11 Removed Content

If a source item disappears or cannot be matched safely, stop the entire
sync. Identify the affected items and keep the last successful board.
The owner can correct the file and retry. Intentional removals also block
sync until resolved. Archive, restore and interactive reconciliation are
deferred to 5.2. Never delete data because a file changed or disappeared.

### 10.12 Local and Hosted Environments

Enable Markdown preview, paste, import, connection and sync only on the
explicitly configured local app and API. Hosted users can open their saved
boards, see the last saved state and continue using ordinary boards.
Enforce the same connected editing rules in both environments.

### 10.13 Markdown Acceptance Criteria

- A valid file creates one ordered board after confirmation. A changed
  preview needs fresh confirmation. Cancellation creates nothing.
- A one-time copy stays independently editable and has no sync action.
- Read-only sync reflects additions, changed checkboxes and matched edits
  exactly once. The file remains byte-for-byte unchanged.
- An invalid file, removal, uncertain match or failed save leaves the
  previous board and all metadata intact. Reconnecting creates no new board.
- Only the authorized owner can read or sync a board. Hosted services
  refuse local operations. Mapped edits fail through both the UI and API.

## 11. Progress Tracking

### 11.1 Overview

Connected boards should make it easy to understand project
progress without navigating away from the Kanban board.

The interface should prioritize visual clarity and minimize
unnecessary cognitive load.

### 11.2 Overall Progress

Display a single overall progress bar above the board.

The summary includes:

- Completion percentage.
- Completed checklist item count.
- Total checklist item count.
- Current focus when available.

Calculate completion using active roadmap checklist items.

Do not count archived items.

Do not treat features and their contained checklist items as
separate units of progress.

A roadmap with no checklist items should display an appropriate
empty state.

Progress represents the proportion of currently documented
checklist items completed, rather than estimated project effort.

### 11.3 Phase Progress

Display a compact numerical completion indicator in each list
header.

Examples:

- 3/6
- 12/16
- 39/75

Keep phase headers numeric. On each roadmap card, show its feature
number and title, a compact progress bar, a percentage and the completed
task count out of the total across its checklists. Show “No tasks” when
there are no checklist items. Ordinary boards retain their existing layout.

Use restrained styling that preserves the existing board
visual hierarchy.

Completed phases may display a subtle completion indicator.

### 11.4 Current Focus

When a roadmap explicitly identifies the current focus:

- Highlight the corresponding card.
- Show the first unchecked task in document order on that card alone.
  Omit the excerpt if all tasks are complete or the focus cannot be uniquely resolved.
- Display its feature number and title in the progress summary.
- Allow users to navigate directly to the card.

Do not assume the earliest incomplete feature is the current focus.

The application must accommodate nonlinear development.

### 11.5 Filtering

Deferred. Keep the full board visible for the first personal trial.

### 11.6 Progress Acceptance Criteria

- Show one overall bar, numeric phase counts and per-card progress.
- Count every active checkbox once. Exclude archived items and To Do Later.
- Derive completion from all the card's tasks, with “No tasks” for an empty card.
- Only a unique explicit focus gets the highlight and first unchecked task.
- Progress changes after a successful sync and survives reload.

## 12. Design and User Experience

Preserve the application's existing design system and visual
language.

Reuse existing components and interactions wherever practical.

New features should:

- Maintain visual consistency.
- Minimize unnecessary interface elements.
- Support keyboard navigation.
- Provide visible focus states.
- Maintain appropriate color contrast.
- Provide understandable loading and error states.
- Avoid unnecessary animation.
- Respect reduced-motion preferences.
- Support existing responsive layouts.

Roadmap-connected boards should remain visually recognizable as
Trellix boards.

Do not introduce a separate analytics dashboard for Version 1.

## 13. Authentication and Security

Retain the existing authentication and signup experience.

Require authentication and verify workspace and board ownership on the
server, including nested resources. Treat Markdown as untrusted input.
Validate size, structure and links. Keep the confirmed read-only handle in browser IndexedDB.
Keep paths and handles local and secrets out of logs. Never send roadmap contents to a model.

## 14. Reliability and Testing

Use the existing Vitest and Playwright suites with disposable fixtures.

### Unit Testing

Check parsing, two task levels, warnings, counts, matching and current focus.

### Integration Testing

Verify authorization with two owners, atomic saves, concurrent confirmations,
retries, rollback and preservation of metadata. Test local and hosted restrictions.

### End-to-End Testing

Exercise preview, editable copy, connection, external edits, manual sync,
reload and recovery from lost access. Verify ordinary creation, editing and
drag and drop. Check keyboard use, focus, small screens and error feedback.

## 15. Version 1 Success Criteria

**MVP 1 is ready for personal use when the owner can complete this trial.**
Verify 4.3 and 4.4 together with isolated data first.

1. Start the local app and API from one checkout. Open an existing ordinary
   board and verify it is still editable.
2. Preview a real roadmap. Create a connected board once and reopen it
   with the same lists, cards, checklists and progress.
3. In Codex or Cursor, add a task, change a checkbox and move current focus.
   Verify the saved board stays unchanged until **Sync Roadmap**.
4. Sync and reload. Verify the new content, counts and focus, with comments
   and attachments preserved. Sync again without creating duplicates.
5. Verify a failed sync leaves the last good board usable and that Trellix
   never changes the source file.

Before release, record the [7.1 and 7.2 checks](Roadmap.md#71--integrated-regression-suite)
for the supported workflows, including access controls, migration recovery,
builds, tests and documentation. Gather feedback from actual use before
expanding scope.

## 16. Version 2 — Deferred Features

Review these ideas after the personal trial. Their inclusion here does
not schedule implementation. Keep their original [roadmap numbers](Roadmap.md#to-do-later).

The [V2 roadmap](Roadmap.md#version-2-ideas-from-prd-16) prioritizes themes based on board photos,
board memory and next-task recommendations, in that order. Initial-session chat
and agent-selected Unsplash covers moved into Phase 3.

- Adaptive planning, card breakdown, board health checks and AI progress summaries.
- Board drafts from PDFs, meeting transcripts, screenshots and other documents.
- Kanban, timeline, calendar and hierarchical roadmap views of the same data.
- Progress rings, milestone celebrations and visual task dependencies.
- 0.8–0.10 — Optional example, package and branding cleanup.
- 3.1–3.6 — Planner comparison, research and longer-term refinement beyond the personal creation session.
- 4.3 — Custom source labels, worktree switching and project duplicate detection beyond known files.
- 5.1–5.2 — Visual comparisons, interactive conflict resolution, removal, archival and restoration.
- 5.3–5.4 — Checkbox write-back and recovery after interrupted writes.
- 6.2 — Progress filters.

- AI-generated board backgrounds.
- Original card illustrations generated by an image model.
- AI-generated stickers.
- Persistent conversational board assistant.
- Optional AI conversion of unsupported Markdown after a standard parse attempt, with explicit consent before sending content and review before accepting changes.
- MVP 2 — Automatic one-way sync through a local NestJS watcher for a single authorized roadmap.
- Automatic synchronization when opening a board.
- Full bidirectional roadmap structure editing.
- Drag-and-drop reordering of connected roadmap content.
- GitHub integration.
- Automatic progress updates from commits or pull requests.
- Direct Obsidian integration.
- MCP integration.
- Evaluate hosted one-time Markdown paste and file imports for editable boards, keeping file connections and sync local.
- Hosted continuous local filesystem synchronization.
- Multiple specialized AI agents.
- Advanced project analytics.
- Editable development methodology settings.
- Multiple development methodology profiles.
- Automatic generation of PRD and architecture documents.
- Automatic generation of Markdown roadmaps from boards.

## 17. Technical Decisions Requiring Investigation

The [architecture notes](Architecture.md#markdown-synchronization) record the
file-access experiments and proposed mapping rules. Verify them with the
[4.3 checklist](Roadmap.md#43--create-a-connected-board). Revisit AI integration,
file writers and repository cleanup only when that work is selected.

## Deferred AI planning reference

<details>
<summary>Original phase 3 requirements and test scenarios</summary>

### 9.1 Overview

AI board generation allows users to create actionable project
boards using natural-language instructions.

The experience should feel conversational, efficient and lightweight.

The agent should exercise judgment about when additional information
or external research is necessary.

### 9.2 Initial Experience

Selecting Generate with AI opens a full-screen creation experience.

The interface includes:

- Personalized greeting when available.
- Natural-language input.
- Multiline input support.
- Submit action.
- Example project prompts.
- Cancel or close action.

The interface should maintain consistency with the existing Trellix
visual language.

### 9.3 Example Prompts

Examples may include:

- Plan a new software project.
- Build an AI-powered product research application.
- Organize a frontend development learning roadmap.
- Plan a trip to New York City.
- Prepare for a software engineering interview.

Selecting an example allows the user to customize the prompt.

### 9.4 Prompt Evaluation

The agent evaluates the submitted prompt to determine:

- The user's objective.
- The appropriate board organization.
- Whether sufficient information is available.
- Whether clarification would materially improve the result.
- Whether external research is necessary.
- Whether the request represents a software development project.

These decisions should be contextual to the submitted request.

Do not require a fixed questionnaire for every project.

### 9.5 Human-in-the-Loop Clarification

When important information is missing, the agent may ask up to
two context-specific clarification questions in one round.

Examples for software development projects:

- What technology stack would you prefer?
- What functionality is essential for the first release?
- Is this a learning project or a production application?

Examples for travel planning:

- How long will the trip last?
- Who will be traveling?
- What activities are you interested in?

Questions must be generated according to the actual request.

The interface should support:

- Selectable answers.
- Custom text responses.
- A "Decide for me" option where appropriate.

Limit the first AI planning flow to one clarification round.

When sufficient information is available, proceed directly to
generation.

### 9.6 Web Search

The agent may use OpenAI's built-in web search tool when the
request benefits from current or externally verified information.

Examples include:

- Travel destinations and attractions.
- Current technology documentation.
- Recently released software features.
- External resources relevant to a project.

Do not perform web searches when the supplied information or
existing model knowledge is sufficient.

Web research must have configurable usage limits.

When web research informs generated content, retain relevant
source links and make them accessible to the user.

Use the built-in search capability for this proposal.

### 9.7 Personalized Development Methodology

Software development projects should follow a configurable
development methodology defined in a Markdown file.

The default methodology should encourage:

- Sequential development phases.
- Independently deliverable features.
- Small, actionable tasks.
- Clear completion criteria.
- Incremental implementation.
- Appropriate testing.
- Accessibility.
- Maintainability.
- MVP prioritization.
- Deferred enhancements.

The development methodology should remain separate from the
application's engineering instructions in AGENTS.md.

It should be possible to adjust the methodology without modifying
the agent's application logic.

The methodology should apply specifically to software development
requests.

General-purpose boards should use an organization appropriate to
their subject.

### 9.8 Generated Board Structure

The agent should produce structured information representing:

- Board title.
- Board description where supported.
- Ordered lists.
- Ordered cards.
- Card descriptions.
- Checklists.
- Checklist items.

Optional information may include:

- Labels.
- Relevant reference links.
- Completion criteria.

For software development projects, the preferred hierarchy is:

Board > Development phase > Feature > Checklist > Checklist item.

Choose a structure that fits the request. For a short trip, group nearby
stops by day and give each stop a named card. Save checklists for actions
such as packing or booking. An informational card can have no checklist.
Distinguish suggestions from confirmed plans.

Generated content must be validated before persistence.

For personal AI board creation, the agent writes a short, visually descriptive
search phrase based on the final plan and clarifications. It should omit private
details and skip the photo if no safe phrase fits. When configured, Trellix sends
the validated background phrase to Unsplash and applies a landscape photo automatically.
Credit the photographer and Unsplash on the board and its tile. A missing key,
unusable phrase or failed search leaves the default background color in place.

During personal board creation the agent may also select up to three cards
for Unsplash covers. Favor distinct visual subjects, such as stops on a trip.
Skip a cover when it adds little value. Send only validated search phrases,
credit the photographer and Unsplash on the card and in its detail view,
and allow normal cover replacement and removal. A failed search leaves the
card plain. Keep original image generation separate from the planning workflow.

### 9.9 Generation Feedback

Open a full-screen prompt with editable examples. Keep follow-up questions
in the same overlay. Stream actual creation stages into a waiting view with
a cancel action. Announce the current activity to screen readers.

Possible activity states include:

- Understanding the project.
- Waiting for clarification.
- Researching relevant information.
- Applying development preferences.
- Organizing lists and tasks.
- Creating the board.

Only display activities that are actually occurring.

Do not display private model reasoning.

Users should receive meaningful error messages when generation
cannot be completed.

Preserve the original prompt when a recoverable error occurs.

### 9.10 Board Creation and Refinement

After successful generation, navigate directly to the newly
created board.

Display the generated lists, cards and checklists using the
existing Kanban interface.

Open Board chat over the new board. Allow users to minimize the panel while
inspecting the board. Show what will change before writing and let users
apply or discard the proposal. Check the board again before applying so an
intervening manual edit is preserved.

Users can request natural-language modifications such as:

- Add a dedicated testing phase.
- Break the authentication feature into smaller tasks.
- Remove deployment from the first version.
- Add accessibility requirements.
- Reorganize the project for a beginner.

The agent should modify the existing generated board while
preserving unrelated content.

The refinement experience should include:

- Natural-language change input.
- Submit action.
- Processing feedback.
- Finish or accept action.
- Dismiss action.

Closing the refinement panel retains the generated board.

A failed refinement must preserve the previously successful board.

The personal chat lasts up to 30 minutes. Finishing, reloading or leaving
the board ends the chat in the browser. Applied changes stay on the board.

The permanent conversational assistant remains a separate idea.

### 9.11 AI Generation Acceptance Criteria

- A detailed prompt can generate a board without clarification.
- An ambiguous prompt can trigger contextual questions.
- Clarification is limited to two questions in one round.
- The agent can selectively invoke web search.
- Software projects follow the configured methodology.
- General-purpose projects receive appropriate board structures.
- Generated lists and cards retain their intended order.
- Generated checklists are associated with the correct cards.
- Invalid generated data cannot create a malformed board.
- Failed generation does not leave an incomplete board.
- Natural-language refinement updates the intended content.
- Previously generated content survives failed refinements.
- The resulting board remains fully editable.

### AI Testing

Mock external AI and web search services in automated tests.

Maintain representative scenarios covering:

- Detailed prompts.
- Ambiguous prompts.
- Software development projects.
- General-purpose requests.
- Requests requiring external information.
- Invalid structured output.
- Tool failures.
- Generation timeouts.
- Refinement failures.

Live AI evaluations should be separate from routine automated
tests and explicitly controlled to avoid unnecessary costs.

</details>
