# Trellix — Product Requirements Document

Version: 1.0
Status: Draft
Product: AI-assisted project planning and management

---

## 1. Product Overview

Trellix is an existing full-stack Kanban application being extended
with AI-assisted board generation and Markdown-based development
roadmap integration.

The application will retain its existing project management
functionality while introducing two primary capabilities:

- Intelligent board generation using an AI agent.
- Visual management of development roadmaps stored in Markdown files.

Trellix should support general-purpose project planning while
providing a personalized experience for software development projects.

The application is primarily a personal productivity tool and a
portfolio project demonstrating practical AI integration and
full-stack engineering.

## 2. Problem Statement

Software projects developed with AI coding assistants frequently
evolve through experimentation, changing requirements, and
nonlinear development.

Markdown roadmaps provide a lightweight way to document development
progress but become difficult to navigate as projects grow.

Developers need a way to:

- Visualize multiple development phases simultaneously.
- Identify incomplete work across different phases.
- Understand overall project progress.
- Maintain an existing Markdown-based workflow.
- Update completion statuses without maintaining duplicate records.
- Generate actionable project plans from natural-language descriptions.

Trellix should reduce administrative overhead and improve visibility
without requiring developers to abandon their existing tools.

## 3. Product Goals

- Preserve the existing Kanban experience.
- Generate useful boards from natural-language prompts.
- Incorporate contextual AI clarification and tool calling.
- Support personalized development methodologies.
- Visualize existing Markdown development roadmaps.
- Maintain synchronization between roadmap files and connected boards.
- Reduce cognitive load through clear progress visualization.
- Provide a polished and accessible user experience.
- Maintain a reliable, testable and maintainable codebase.

## 4. Target Users

### Primary User

A software developer who:

- Uses AI coding assistants such as Codex, Cursor or Claude.
- Maintains development documentation in Markdown.
- Uses phased development roadmaps.
- Frequently works on features out of sequence.
- Prefers lightweight development processes.
- Benefits from visual organization and progress tracking.

### Secondary Users

- Developers exploring AI-assisted project management.
- Individuals creating general-purpose project boards.
- Portfolio visitors evaluating the application's capabilities.

## 5. Existing Application

Trellix is an existing monorepo containing a Next.js frontend,
NestJS backend and supporting packages.

The existing implementation must be audited before significant
architectural decisions are made.

Known or previously implemented capabilities include:

- Authentication.
- Board management.
- List management.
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

Before implementing new product features, establish a reliable
baseline for the existing application.

### Requirements

- Audit the repository structure.
- Identify unused applications and packages.
- Identify obsolete template functionality and branding.
- Verify frontend and backend communication.
- Verify authentication and authorization.
- Inspect the existing database schema.
- Confirm the current database provider.
- Evaluate migration to Neon PostgreSQL if necessary.
- Review dependencies and compatibility.
- Identify deprecated or unsupported functionality.
- Review existing automated tests.
- Establish successful development and production builds.

Remove unnecessary applications and dependencies only after
confirming they are not required by retained functionality.

Avoid broad dependency upgrades without a demonstrated benefit.

Preserve existing user data.

## 7. Board Creation

The existing Create Board action will support three creation methods.

### 7.1 Create Manually

Preserve the existing manual board creation experience.

Users can create a standard board and manage its contents manually.

### 7.2 Generate with AI

Users describe a project in natural language.

An AI agent evaluates the request, asks clarifying questions when
necessary, optionally performs web research and generates a
structured board.

### 7.3 Connect Markdown Roadmap

Users connect an existing Markdown roadmap to Trellix.

Trellix creates a visual board representing the roadmap and
establishes a relationship with the source document.

Continuous filesystem access is initially intended for local
development environments.

## 8. Board Creation User Flow

### 8.1 Creation Method Selection

Selecting Create Board presents three distinct options:

- Create manually.
- Generate with AI.
- Connect Markdown Roadmap.

Each option includes a concise description and recognizable icon.

Selecting an option opens the corresponding creation experience.

Users can return to the previous selection without creating a board.

---

## 9. AI Board Generation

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
three context-specific clarification questions.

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

Version 1 supports one clarification round.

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

Do not introduce Firecrawl or separate web crawling infrastructure
for Version 1.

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

Generated content must be validated before persistence.

Generated boards should use an appropriate default background color.

AI-generated images are excluded from Version 1.

### 9.9 Generation Feedback

Provide visible feedback while the agent processes the request.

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

Present a temporary, dismissible refinement panel overlaying
the board.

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

The refinement interface is limited to the initial creation
experience.

A permanent conversational assistant is excluded from Version 1.

### 9.11 AI Generation Acceptance Criteria

- A detailed prompt can generate a board without clarification.
- An ambiguous prompt can trigger contextual questions.
- Clarification is limited to three questions in one round.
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

---

## 10. Markdown Roadmap Integration

### 10.1 Overview

Trellix should connect directly to an existing Markdown roadmap
without requiring Obsidian, an Obsidian plugin, GitHub integration
or an MCP server.

The Markdown document is the authoritative source of truth for
roadmap structure and development progress.

Trellix provides a visual representation of the roadmap using
its existing board interface.

Markdown synchronization should use deterministic application
logic and should not require AI API requests.

### 10.2 Supported Project Documentation

The intended development workflow commonly includes:

- AGENTS.md
- PRD.md
- ARCHITECTURE.md
- ROADMAP.md

Only the roadmap document is required for Version 1.

Supporting documents must not be required to establish a
roadmap connection.

### 10.3 Supported Markdown Structure

The initial supported format should accommodate the following:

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
| Project heading | Board name |
| Phase heading | List |
| Numbered feature | Card |
| Exercise heading | Checklist |
| Checkbox | Checklist item |
| Supporting prose | Card description where appropriate |
| Current focus | Highlighted card |
| Deferred work | Corresponding deferred section |

Preserve original feature numbering and ordering.

Do not use AI to reinterpret or reorganize an existing roadmap.

### 10.5 Connection User Flow

Selecting Connect Markdown Roadmap opens a connection dialog.

Users can:

- Select or authorize access to a local roadmap file.
- View the detected project title.
- Review the number of phases.
- Review the number of cards.
- Review the number of checklist items.
- Review existing completion progress.
- Confirm creation of the connected board.

The application should identify invalid or unsupported documents
before creating a board.

Prevent accidental duplicate connections to the same roadmap
within the same user workspace.

### 10.6 Connected Board Behavior

Connected boards use the existing Kanban interface with
restrictions appropriate to synchronized content.

The following are controlled by the roadmap:

- Phase names.
- Phase ordering.
- Feature names.
- Feature ordering.
- Roadmap-derived descriptions.
- Checklist names.
- Checklist item text.
- Checklist ordering.

The following interactions are supported in Trellix:

- Checking and unchecking checklist items.
- Viewing card details.
- Viewing progress.
- Adding comments.
- Managing attachments.
- Managing Trellix-specific metadata.
- Customizing the board's existing appearance.

Dragging and dropping roadmap-controlled lists and cards is
disabled for Version 1.

Users must not be able to independently rename, reorder, delete
or restructure synchronized roadmap content through Trellix.

These restrictions must also be enforced by the backend.

Standard boards remain unaffected by these restrictions.

### 10.7 Card Detail Experience

Reuse the existing Trellix card detail modal.

Connected cards should display:

- Original feature number and title.
- Feature description where available.
- Multiple exercise checklists.
- Interactive checklist completion controls.
- Comments and attachments.
- A subtle indication that the card is roadmap-connected.

Roadmap-controlled text and structure should be read-only.

Checklist completion should remain interactive.

A connected card containing checklist items is considered complete
when all mapped checklist items are complete.

Do not provide an independent card completion action that creates
a conflict with the roadmap.

### 10.8 Manual Synchronization

Version 1 should provide an explicit Sync Roadmap action.

When synchronization is requested, Trellix should:

- Read the latest authorized roadmap document.
- Identify new phases and features.
- Identify updated content.
- Identify changed completion statuses.
- Identify removed content.
- Update the corresponding board representation.
- Preserve unrelated Trellix-specific metadata.
- Recalculate progress.

Display synchronization status and the last successful
synchronization time.

Repeated synchronization of an unchanged document must not
create duplicates or unnecessary changes.

Continuous filesystem monitoring is deferred.

### 10.9 Completion Updates

When a user checks or unchecks a roadmap-connected checklist item,
Trellix should update the corresponding Markdown checkbox.

Only the intended checkbox should be modified.

Preserve surrounding Markdown content, formatting, links,
comments, headings and unrelated changes.

The database and displayed completion state should reflect the
successfully updated document.

If the Markdown document cannot be updated safely:

- Do not report the change as successfully synchronized.
- Preserve the original document.
- Restore or reconcile the displayed completion state.
- Provide a meaningful error and recovery action.

### 10.10 Synchronization Integrity

The architecture must provide a reliable method of associating
roadmap elements with existing database records.

The solution must account for:

- Renamed features.
- Reordered features.
- Renamed checklist items.
- Duplicate checklist wording.
- Added and removed tasks.
- Concurrent document changes.
- Missing or relocated documents.
- Interrupted synchronization.
- Database or filesystem failures.

The architecture audit should evaluate suitable identification
and reconciliation strategies before implementation.

Do not rely exclusively on line numbers or potentially duplicated
task descriptions.

Do not silently introduce additional files or modify existing
Markdown conventions without documenting the decision.

If an item cannot be matched reliably, flag the ambiguity rather
than risk updating the wrong content.

### 10.11 Removed Content

When roadmap-controlled content is removed from the source
document, archive the corresponding records where supported.

Preserve associated comments, attachments and other user data.

Do not permanently delete content solely because it disappeared
from the roadmap.

The application must distinguish an intentionally removed section
from a missing, unreadable or incorrectly parsed document.

### 10.12 Local and Hosted Environments

Live roadmap synchronization is initially intended for local use.

The application must clearly communicate when local filesystem
access is unavailable.

Hosted users must retain access to standard board creation and
AI board generation.

A hosted deployment must not expose local filesystem access.

Previously synchronized content must never be represented as
current when its source document cannot be reached.

### 10.13 Markdown Acceptance Criteria

- A valid roadmap creates the expected phases and cards.
- Multiple exercise checklists appear within the correct cards.
- Original feature numbering is preserved.
- Existing completion states are accurately represented.
- Synchronizing an unchanged roadmap produces no duplicates.
- Newly added roadmap items appear after synchronization.
- Removed features are archived without losing user metadata.
- Checking an item updates the correct Markdown checkbox.
- Unchecking an item updates the correct Markdown checkbox.
- Unrelated Markdown content remains unchanged.
- Ambiguous matches do not result in incorrect writes.
- Missing documents do not cause mass archival.
- Roadmap-controlled content cannot be reordered through Trellix.
- Synchronization does not require AI API usage.

---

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

Do not display individual progress bars within lists.

Use restrained styling that preserves the existing board
visual hierarchy.

Completed phases may display a subtle completion indicator.

### 11.4 Current Focus

When a roadmap explicitly identifies the current focus:

- Highlight the corresponding card.
- Display its feature number and title in the progress summary.
- Allow users to navigate directly to the card.

Do not assume the earliest incomplete feature is the current focus.

The application must accommodate nonlinear development.

### 11.5 Filtering

Provide lightweight controls to:

- Hide completed cards.
- Hide completed phases.
- Identify partially completed features.
- Restore the complete board view.

Filtering must not modify underlying roadmap data.

The overall progress calculation should remain consistent when
filters are applied.

### 11.6 Progress Acceptance Criteria

- Completion totals match the source roadmap.
- Only one overall progress bar is displayed.
- Each applicable phase displays numerical completion counts.
- Updating a checkbox recalculates progress.
- Current focus is accurately identified when available.
- Completed work can be hidden without deleting data.
- Filtering does not alter the overall completion percentage.

---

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

Users must authenticate before accessing private boards or
generating AI boards.

Requirements include:

- Enforce board ownership and authorization.
- Protect AI service credentials.
- Validate incoming requests and generated content.
- Apply configurable AI usage limits.
- Prevent unrestricted local filesystem access.
- Restrict roadmap operations to explicitly authorized documents.
- Prevent unauthorized cross-user access.
- Treat external web content and imported Markdown as untrusted data.
- Avoid exposing private roadmap contents through AI requests.
- Avoid logging sensitive information.

AI-generated or externally retrieved content must never override
application security or authorization rules.

## 14. Reliability and Testing

Audit the existing testing infrastructure before introducing
additional tools.

Prefer the existing Vitest and Playwright configurations where
appropriate.

### Unit Testing

Cover:

- Markdown parsing.
- Roadmap mapping.
- Completion calculations.
- Checklist identification.
- Synchronization reconciliation.
- AI structured output validation.
- Agent decision handling.
- Permission rules.

### Integration Testing

Cover:

- Board creation.
- Database persistence.
- Multiple checklists per card.
- Authentication and authorization.
- Roadmap import.
- Repeated synchronization.
- Safe Markdown updates.
- Synchronization recovery.
- AI generation and refinement.

### End-to-End Testing

Cover critical user workflows:

- Manual board creation.
- Standard board editing and drag-and-drop.
- AI board generation.
- AI clarification.
- Board refinement.
- Markdown connection.
- Roadmap synchronization.
- Checklist completion.
- Progress filtering.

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

## 15. Version 1 Success Criteria

Version 1 is successful when:

- The existing application has a verified working baseline.
- Unnecessary experimental applications are safely removed.
- Existing standard board functionality remains operational.
- Users can create boards through all supported creation methods.
- AI generation produces actionable, structured boards.
- The agent can ask relevant clarification questions.
- The agent can selectively invoke web search.
- Software development boards use personalized methodology.
- Generated boards can be refined through natural language.
- Existing Markdown roadmaps can be visualized accurately.
- Manual synchronization safely updates connected boards.
- Checklist completion can update the source Markdown document.
- Project progress is visible and accurate.
- Critical workflows have automated test coverage.
- Relevant build, lint, type-check and test commands pass.
- Project documentation reflects the implemented application.

## 16. Version 2 — Deferred Features

The following features are intentionally excluded from Version 1:

- AI-generated board backgrounds.
- AI-generated card covers.
- AI-generated stickers.
- Persistent conversational board assistant.
- Automatic filesystem monitoring.
- Automatic synchronization when opening a board.
- Full bidirectional roadmap structure editing.
- Drag-and-drop reordering of connected roadmap content.
- GitHub integration.
- Automatic progress updates from commits or pull requests.
- Direct Obsidian integration.
- MCP integration.
- Hosted continuous local filesystem synchronization.
- Multiple specialized AI agents.
- Advanced project analytics.
- Editable development methodology settings.
- Multiple development methodology profiles.
- Automatic generation of PRD and architecture documents.
- Automatic generation of Markdown roadmaps from boards.

## 17. Technical Decisions Requiring Investigation

The following decisions should be resolved during the repository
audit and architecture planning process:

- Current database provider and migration requirements.
- Existing frontend support for multiple checklists.
- Existing data model suitability for connected boards.
- Safe local filesystem access.
- Stable identification of Markdown elements.
- Reconciliation between Markdown and database records.
- Failure recovery across filesystem and database operations.
- AI agent SDK and execution strategy.
- Generation progress streaming.
- AI usage limits and cost controls.
- Integration with existing frontend state management.
- Safe removal of unused monorepo applications and packages.

Document significant tradeoffs in ARCHITECTURE.md.

Avoid introducing infrastructure that is unnecessary for
Version 1.