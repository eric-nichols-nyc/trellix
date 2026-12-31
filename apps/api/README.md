# API

NestJS REST API for a Trello-style app: **boards**, **lists**, **cards**, **comments**, **checklists**, and **checklist items** (plus **workspaces** and **users/me**).

## Quick start

```bash
# From repo root
pnpm --filter api dev

# Or from this directory
pnpm dev
```

Configure [the API environment](.env.example) and follow [Better Auth setup and migration](docs/better-auth.md). Confirm the Neon branch before any schema changes.

### Why some tables are missing in Neon

`prisma/schema.prisma` is the **full** data model (`Workspace`, `Label`, `Comment`, `Checklist`, `CheckItem`, card–label join, etc.). The files under `prisma/migrations/` only describe an **older, partial** evolution (initial `User` / `Board` / `List` / `Card`, a few column changes, and `Attachment`). They do **not** recreate every table in the current schema.

So if you only run **`prisma migrate deploy`** (or reset) and never **`db push`**, the database can end up with a small subset of tables—while the app and Prisma client expect the whole schema.

**Fix (development / when you can afford schema changes):** from `apps/api`, with `DATABASE_URL` pointing at the right Neon branch:

```bash
pnpm db:push
```

That syncs the live database to `schema.prisma` (creates missing tables and columns). Use a **non-production** branch first if you are unsure. **`migrate reset`** alone will not add `Workspace` and friends until the migration history is brought in line with the schema (a larger cleanup / baseline task).

If `db push` reports conflicts, stop and inspect the schema difference before proceeding. Keep connection strings and private data out of reports.

**Demo data:** `pnpm db:seed` creates a synthetic user (`user_seed_local_demo`) plus workspace + **Seed board** graph. Use `pnpm db:seed -- --fresh` to wipe and recreate that synthetic user.

To seed an existing disposable user, set `SEED_USER_ID` to the **local UUID** from `GET /api/users/me` and run `pnpm --filter api db:seed` from the root. Optionally specify `SEED_WORKSPACE_ID`. Avoid destructive seed options.

### Postman / local testing

Import [the API collection](postman/Trello-API.postman_collection.json). Set `baseUrl` to the Nest origin plus `/api`. Use a short-lived Better Auth JWT from a signed-in test session for the private `token` variable. Keep it out of saved exports, logs and source control. Paths below are relative to `baseUrl`.

**Handy flow:**

- **`GET /users/me`** – Returns the current DB user and **`workspaces`** (includes the default **"My workspace"** after the first authed request). Use a workspace **`id`** as **`workspaceId`** when creating a board.
- **`POST /boards`** – Body: `{ "name": "My First Board", "workspaceId": "<uuid from /users/me>" }`
- **`GET /boards`** – List boards
- **`GET /boards/:id`** – Board by id (set `boardId` in collection variables after creating)
- **`PATCH /boards/:id`** – Body: `{ "name": "...", "background": "...", "closed": false }` (fields optional)
- **`DELETE /boards/:id`**

**Lists** (nested under a board)

| Method | Path | Auth (Bearer) |
|--------|------|-----------------|
| `GET` | `/boards/:boardId/lists` | Yes |
| `POST` | `/boards/:boardId/lists` | Yes — body: `{ "name": "…", "pos"?: number, "closed"?: boolean }` |
| `GET` | `/lists/:id` | Yes |
| `PATCH` | `/lists/:id` | Yes |
| `DELETE` | `/lists/:id` | Yes |

**Cards** (nested under a list)

| Method | Path | Auth |
|--------|------|------|
| `GET` | `/lists/:listId/cards` | Yes |
| `POST` | `/lists/:listId/cards` | Yes — body: `name`, optional `description`, `pos`, `closed`, `dueDate`, `assigneeId` |
| `GET` | `/cards/:id` | Yes |
| `PATCH` | `/cards/:id` | Yes — optional `listId` (same board only), `assigneeId`, etc. |
| `DELETE` | `/cards/:id` | Yes |

**Comments** (on a card; **POST** sets **`authorId`** from the JWT user)

| Method | Path | Auth |
|--------|------|------|
| `GET` | `/cards/:cardId/comments` | Yes |
| `POST` | `/cards/:cardId/comments` | Yes — body: `{ "text": "…" }` |
| `GET` | `/comments/:id` | Yes |
| `PATCH` | `/comments/:id` | Yes |
| `DELETE` | `/comments/:id` | Yes |

**Checklists & items**

| Method | Path | Auth |
|--------|------|------|
| `GET` | `/cards/:cardId/checklists` | Yes |
| `POST` | `/cards/:cardId/checklists` | Yes — body: `{ "name": "…", "pos"?: number }` |
| `GET` | `/checklists/:id` | Yes |
| `PATCH` | `/checklists/:id` | Yes |
| `DELETE` | `/checklists/:id` | Yes |
| `GET` | `/checklists/:checklistId/items` | Yes |
| `POST` | `/checklists/:checklistId/items` | Yes — body: `name`, optional `pos`, `completed` |
| `GET` | `/checklist-items/:id` | Yes |
| `PATCH` | `/checklist-items/:id` | Yes |
| `DELETE` | `/checklist-items/:id` | Yes |

Collection variables: `baseUrl` (default `http://localhost:3000`), `boardId` (set from a create response).

### User & default workspace provisioning

The [guard](src/auth/auth.guard.ts) resolves each verified session to a local owner through [UsersService](src/users/users.service.ts). The first request creates a user with one workspace. An address conflict returns 409 without changing ownership. Existing owners can be mapped once during deployment. All workspace routes are owner-scoped. `DELETE /api/users/me` permanently removes the managed identity and local data together. Use only disposable test accounts. See [Better Auth rollout](docs/better-auth.md).

## How NestJS works in this app

### Modules, controllers, and services

- **Modules** group the app into features. Each module declares its controllers and providers (e.g. services) and can import other modules.
- **Controllers** define HTTP routes. They use decorators like `@Controller('boards')`, `@Get()`, `@Post()`, `@Body()`, `@Param()` to map requests to handler methods.
- **Services** hold business logic and database access. Controllers depend on services via **dependency injection (DI)**: Nest injects the service into the controller constructor.

Example: `BoardsController` has `constructor(private readonly boardsService: BoardsService)`. Nest creates one `BoardsService` (and its dependency `PrismaService`) and passes it in. You never call `new BoardsService()` yourself.

### Project layout

| Path | Purpose |
|------|--------|
| `src/main.ts` | Bootstrap: create app, CORS, global pipes, listen on port. |
| `src/app.module.ts` | Root module: imports feature modules, registers `AppController` / `AppService`. |
| `src/prisma/` | `PrismaModule` and `PrismaService` (Prisma client with pg adapter). Global, so any module can inject `PrismaService`. |
| `src/users/` | `UsersModule`, `UsersService`. |
| `src/app.controller.ts` | Root routes + **`GET /users/me`** (current user + workspaces). |
| `src/boards/` | `BoardsModule`, board CRUD. |
| `src/lists/` | `ListsModule`, **`boards/:boardId/lists`** + **`/lists/:id`**. |
| `src/cards/` | `CardsModule`, **`lists/:listId/cards`** + **`/cards/:id`**. |
| `src/comments/` | `CommentsModule`, **`cards/:cardId/comments`** + **`/comments/:id`**. |
| `src/checklists/` | `ChecklistsModule`, card checklists, **`/checklists`**, **`checklist-items`**. |
| `src/workspaces/` | `WorkspacesModule`. |
| `src/auth/` | Bearer verification and local owner resolution. |
| `src/common/pipes/` | Shared pipes (e.g. `ZodValidationPipe`). |

Routes are defined in controllers: base path from `@Controller(...)`, method and path from `@Get()`, `@Post()`, `@Patch()`, `@Delete()`, etc.

---

## Validation

We use two validation approaches.

### 1. Global: class-validator + ValidationPipe

In `main.ts` we register a global **ValidationPipe** with:

- **whitelist: true** – strip properties not present on the DTO.
- **forbidNonWhitelisted: true** – return 400 if the client sends extra properties.
- **transform: true** – coerce query/body to the types declared on the DTO.

For this to work, request body DTOs must use **class-validator** decorators (e.g. `@IsString()`, `@IsNotEmpty()`, `@IsOptional()`). Only decorated properties are considered “whitelisted.” Example: `UpdateBoardDto` in `src/boards/dto/update-board.dto.ts` uses `@IsOptional()` and `@IsString()` so `PATCH /boards/:id` body is validated and typed.

### 2. Per-route: Zod + ZodValidationPipe

For **create board** we validate with **Zod** instead of class-validator:

- **Schema:** `src/boards/schemas/create-board.schema.ts` defines `createBoardSchema` (`name`, `workspaceId`, …) and exports the type `CreateBoardInput`.
- **Pipe:** `src/common/pipes/zod-validation.pipe.ts` is a generic pipe that takes a Zod schema, runs `safeParse()` on the incoming value, and throws `BadRequestException` with the first error message if validation fails.
- **Usage:** The create handler uses `@UsePipes(new ZodValidationPipe(createBoardSchema))` and types the body as `CreateBoardInput`. The global ValidationPipe still runs first, but the Zod pipe runs on the same body and effectively “owns” validation for that route.

So in this app:

- **POST** bodies for boards, lists, cards, comments, checklists, and checklist items – validated with **Zod** via `ZodValidationPipe` and the matching `create*.schema.ts`.
- **PATCH** routes – validated with **class-validator** via the global **ValidationPipe** and the corresponding `Update*Dto` class.

---

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start in watch mode (default port 3000). |
| `pnpm build` | Generate Prisma client and build for production. |
| `pnpm start` | Run production build. |
| `pnpm db:generate` | Generate Prisma client. |
| `pnpm db:push` | Push schema to the database (no migrations). |
| `pnpm db:studio` | Open Prisma Studio. |
| `pnpm db:seed` | Insert demo user + board data (`-- --fresh` to reset). |
