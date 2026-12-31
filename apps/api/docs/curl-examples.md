# cURL examples (Nest API)

All routes live under the **`/api`** prefix (see `main.ts`). Replace placeholders:

| Placeholder | Meaning |
|-------------|---------|
| `API` | API origin, e.g. `http://localhost:3000` |
| `TOKEN` | Short-lived Better Auth JWT for a disposable test user |
| `WORKSPACE_ID` | UUID from `GET …/users/me` → `workspaces[].id` or create workspace |
| `CARD_KEY` | Card `id` or `shortLink` |

Obtain a JWT from the signed-in frontend session through `/api/auth/token`. Keep it in memory and out of logs and shell history. See [setup](better-auth.md).

---

## Public

```bash
curl -sS "$API/api/health"
```

---

## Current user

```bash
curl -sS -H "Authorization: Bearer $TOKEN" "$API/api/users/me"
```

```bash
# Permanently deletes the managed identity and project data. Disposable test accounts only.
curl -sS -X DELETE -H "Authorization: Bearer $TOKEN" "$API/api/users/me"
```

---

## Board templates (catalog)

```bash
curl -sS -H "Authorization: Bearer $TOKEN" "$API/api/board-templates"
```

New templates are added as JSON in the repo, not via HTTP — see [board-templates.md](./board-templates.md).

---

## Boards

**List** (current user):

```bash
curl -sS -H "Authorization: Bearer $TOKEN" "$API/api/boards"
```

**Create** (empty board):

```bash
curl -sS -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"My board\",\"workspaceId\":\"$WORKSPACE_ID\"}" \
  "$API/api/boards"
```

**Create from template** (`templateId` must exist in the server registry, e.g. `simple-kanban`):

```bash
curl -sS -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"From template\",\"workspaceId\":\"$WORKSPACE_ID\",\"templateId\":\"simple-kanban\"}" \
  "$API/api/boards"
```

**Get one** (`BOARD_KEY` = board `id` or `shortLink`):

```bash
curl -sS -H "Authorization: Bearer $TOKEN" "$API/api/boards/$BOARD_KEY"
```

**Patch / delete** (`BOARD_ID` = primary UUID):

```bash
curl -sS -X PATCH \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Renamed"}' \
  "$API/api/boards/$BOARD_ID"
```

```bash
curl -sS -X DELETE -H "Authorization: Bearer $TOKEN" "$API/api/boards/$BOARD_ID"
```

---

## Cards

**Upload attachment** (multipart field `file`; optional `name` to override the stored display name; PDF, images, and other allowed types per API — max 25 MB):

```bash
curl -sS -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/path/to/document.pdf" \
  -F "name=Q4 report" \
  "$API/api/cards/$CARD_KEY/attachments"
```

**Attach a link** (JSON body; optional `name` overrides the default hostname label):

```bash
curl -sS -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"url\":\"https://example.com/doc\",\"name\":\"Example doc\"}" \
  "$API/api/cards/$CARD_KEY/attachments/link"
```

---

## Shell helpers

```bash
export API=http://localhost:3000
read -rs TOKEN  # enter the temporary token without echoing it
export WORKSPACE_ID='xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'
export CARD_KEY='xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'
```

Pretty-print JSON if you have `jq`:

```bash
curl -sS -H "Authorization: Bearer $TOKEN" "$API/api/users/me" | jq
```
