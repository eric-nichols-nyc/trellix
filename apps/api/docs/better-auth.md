# Moving Trellix accounts to Better Auth

Trellix uses Neon-managed Better Auth. Next.js handles sign-in and cookies. Nest verifies the resulting JWT and checks the current managed identity before using the existing local owner ID. No reset, password export or Clerk deletion is required.

## Set up an isolated branch

1. Branch a database that already contains the product schema. Enable Better Auth on the **child branch**. Enable email and password and allow signup. Turn off `require_email_verification`, `send_verification_email_on_sign_up` and `send_verification_email_on_sign_in`. Keep `revoke_sessions_on_password_reset` on. Signup should create a session immediately. The form requests [email codes](https://neon.com/docs/auth/guides/plugins/email-otp) only for password recovery. Configure Google and email delivery for the target environment. Allow localhost only for development.
2. Confirm the selected Neon branch ID with `SELECT current_setting('neon.branch_id')` and compare it with the branch in the dashboard. Check the database name, existing columns and migration history. Confirm the API role can read and lock `neon_auth."user"` and remove a disposable identity. Do not grant these privileges to a browser role.
3. On an existing schema, review and apply [the identity migration](../prisma/migrations/20261230000000_better_auth_identity/migration.sql) once in a transaction. It makes the legacy ID optional and adds a unique nullable UUID. Existing ownership and data remain in place. If applied manually, verify both fields and the unique index before recording it with `pnpm --filter api exec prisma migrate resolve --applied 20261230000000_better_auth_identity`. Older migrations only cover part of the schema. Do not replay them blindly.
4. Configure the [API](../.env.example) and [frontend](../../app/.env.example) from their examples. Both need the **same** branch-specific `NEON_AUTH_BASE_URL` ending in `/auth`. Use the branch's pooled connection for Nest. Generate an independent random cookie secret of at least 32 characters for each environment. Never put private configuration in a public variable.
5. Run `pnpm --filter api db:generate`, then start both apps. To run alongside the original checkout, use `PORT=3003` and `APP_ORIGIN=http://localhost:3006` for Nest, and set both frontend API origins to `http://localhost:3003`. Run `pnpm --filter api dev` and `pnpm --filter app exec next dev -p 3006 --hostname localhost` in separate terminals. Use `E2E_PORT=3006 pnpm --filter app test:e2e` for public browser checks.

## Keep an existing workspace

Better Auth is the only login provider. There is no user-facing account transfer. Existing mappings work unchanged. If a new identity uses an address already held by another local row, Nest returns 409 and leaves all data untouched.

For the personal deployment, associate the existing owner **once**, during the approved maintenance window. No previous login is needed.

1. Independently establish the original local `User.id` and Google provider subject from the owner's previously confirmed preview mapping. Confirm the production owner and boards match. Keep identifiers private.
2. After the identity migration, sign in with that Google account on the gated production app. A temporary workspace conflict is expected until the mapping is written. Check the production Better Auth identity has only the expected Google account, is active and verified, and has the same provider subject. Stop on any discrepancy. Never use an address or a preview auth UUID as proof of ownership.
3. In a transaction, bind the checked local owner ID, production auth UUID and independently confirmed Google subject as parameters to the statement below. Require exactly one returned row and compare the owner and board graph before committing. Roll back on any mismatch. Keep unrelated owners untouched.
4. Reload the workspace and verify a second login opens the original boards. Future logins use the stored UUID. No ongoing transfer service or original provider session is needed.

```sql
UPDATE "User" AS u
SET "authUserId" = a.id, "updatedAt" = CURRENT_TIMESTAMP
FROM neon_auth."user" AS a
JOIN neon_auth.account AS g ON g."userId" = a.id
WHERE u.id = $1 AND u."authUserId" IS NULL
  AND a.id = $2::uuid AND a.banned IS NOT TRUE AND a."emailVerified" IS TRUE
  AND g."providerId" = 'google' AND g."accountId" = $3
  AND lower(u.email) = lower(a.email)
  AND NOT EXISTS (SELECT 1 FROM neon_auth.account x WHERE x."userId" = a.id AND x.id <> g.id)
  AND NOT EXISTS (SELECT 1 FROM "User" other WHERE other."authUserId" = a.id)
RETURNING u.id;
```

## Provider checks on disposable accounts

Use a disposable Google account in the isolated preview. Choose **Continue with Google** and check the return to `/w`, one default workspace, a persisted edit, logout and repeat login. Test conflicts without giving a second account access. See [Neon's Google provider guidance](https://neon.com/docs/auth/guides/setup-oauth) for the production client and callback. Password reset uses an emailed code. Signup does not.

## Vercel rollout and rollback

Nest runs as CommonJS. Keep the native dynamic import of `jose` in `AuthService` and the inherited NodeNext module settings. To reproduce Vercel’s module loading locally, build the API and run `pnpm --filter api exec node --no-experimental-require-module dist/main.js` on a free port. Verify `GET /api/health` returns 200 and an unauthenticated `GET /api/workspaces/mine` returns 401. A successful build alone does not exercise function startup.

Use separate preview configuration for the frontend and API. For a publicly reachable API set both Next.js URL variables to the API origin before building. Set Nest's `APP_ORIGIN` and the allowed auth redirect origin to the exact preview frontend origin. Use a stable, approved hostname for migration. Check that deployment protection permits the intended server and browser traffic. Never put a protection bypass secret in the browser.

For two [protected previews on the same Vercel team](https://vercel.com/changelog/deployment-protection-now-supports-protected-rewrites), scope variables to the Git branch. Set `API_URL` to the stable API branch origin and `NEXT_PUBLIC_API_URL=/backend` on the frontend. Next rewrites `/backend/api/*` to Nest. Server requests use the same frontend origin, forwarding only the deployment session cookie alongside the app bearer token. Enable Vercel system environment variables for `VERCEL_BRANCH_URL` and `VERCEL_URL`. Sign in to Vercel with team access on the stable frontend branch URL. Shareable links do not grant cross-project access. Verify that `/api/backend-health` returns `{"ok":true,"backend":{"status":"ok"}}` and that unauthenticated `/backend/api/workspaces/mine` returns 401.

Test cold start, email delivery, recovery, Google callback, session restore, sign-out and direct browser writes. Test both owners, including anonymous denial and rejected cross-owner deletion. Verify the retired webhook path returns 404. A signed bearer token can outlive sign-out until expiry (15 minutes observed on the development branch). Removing the managed identity blocks it immediately.

## Production cutover

**Hold the merge.** Both projects build from `main`. Production domain assignment was paused and the Better Auth variables staged. Recheck the hold and generated URL protection before releasing. A green preview does not authorize a production deployment.

### Before deployment

- [ ] On a fresh isolated branch repeat signup without a code, password reset via an inbox, Google consent and return to `/w`, denied foreign access and account deletion on disposable fixtures. Rehearse the operator mapping on an isolated copy. Compare owner UUIDs and the entire nested board graph. Rehearse rollback.
- [ ] Confirm a way to hold **both** production promotions and gate all traffic, including direct API access, before merging. Record the previous frontend and API deployment IDs, domains and environment versions. Verify the hold. If either project can still publish automatically, stop before merging. [Vercel staging](https://vercel.com/docs/deployments/promoting-a-deployment) can hold custom domain assignment, but generated URLs may still serve the new build against production data. Verify protection on those paths and old deployment URLs separately.
- [ ] Inventory every Clerk webhook destination and deployment that can write to this database, including old aliases and retry queues. Pause writes and registration, drain requests, disable all those receivers and deliveries, and confirm no in-flight events remain. The new API's 404 alone is insufficient.
- [ ] Capture a recoverable database point with timestamp, branch and database IDs. Restore it to an isolated target and check the schema, ownership joins, row counts and sampled board contents. Verify a separate recovery plan for managed identities, provider settings and secrets. Do not assume a database restore reconfigures the provider.

### Environment and schema

- [ ] Configure the target Neon Auth branch for immediate signup and session revocation on reset as above. Use a working production sender and Google credentials, register the exact provider callback shown by Neon in Google and allow only the intended HTTPS frontend return origins. Disable localhost in production. Check for pre-existing or disputed identities before enabling signup.
- [ ] Set `NEON_AUTH_BASE_URL` to the same production branch endpoint ending in `/auth` in both projects. For Nest set the pooled `DATABASE_URL`, exact HTTPS `APP_ORIGIN`, and `CLOUDINARY_URL` or all of `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`. Verify API role permissions against the managed tables.
- [ ] For Next set a new private `NEON_AUTH_COOKIE_SECRET` of at least 32 random characters. Set `API_URL` and build-time `NEXT_PUBLIC_API_URL` to the public production API origin without a trailing slash or `/api`. Preserve `NEXT_PUBLIC_TINYMCE_API_KEY` for editors. Leave `TRELLIX_LOCAL_ROADMAP_ORIGIN` unset. Never copy preview secrets or rely on the preview rewrite on a custom production domain.
- [ ] Check branch ID and schema as in isolated setup. Audit case-insensitive email duplicates, legacy IDs, nulls and orphaned relations. Resolve anomalies before continuing. Apply only the reviewed identity migration in one transaction on the existing schema. Verify nullable legacy IDs, unique nullable UUIDs, unchanged Clerk mappings, owner IDs, foreign keys and child counts before commit. Record migration history after success. Never use reset, schema push or an unreviewed full replay here.

### Release and verification

- [ ] With both promotions held and traffic gated, build the approved revision for both projects. Stage Nest first. Confirm cold start, health, missing-token 401, old webhook 404, correct issuer, CORS and database target. Then stage Next.js and verify backend health through it. Do not serve mixed Clerk and Better Auth versions.
- [ ] Promote the matched pair under the gate. Verify the [personal owner mapping](#keep-an-existing-workspace), unchanged workspace and board data, new registration without a code, Google return, reset, reload, sign-out, cross-owner denials, a persisted edit and the disabled roadmap page. Use a separate authorized smoke plan for any live writes. Stop on a mismatch. Reopen traffic only after the checks pass.
- [ ] Monitor login errors, 401/403/409 rates, missing workspaces, duplicate mappings and webhook traffic. Retire unused provider credentials after the rollback window. Preserve data and historical IDs.

### Recovery rehearsal

1. On a disposable Neon branch, confirm the branch ID and capture the current flushed WAL position with `SELECT current_setting('neon.branch_id'), pg_current_wal_flush_lsn()`. Record ordered per-table contents or fingerprints, counts and ownership joins under a consistent read. Keep any private comparison data local.
2. After recording the position, rename a disposable workspace and create a board. Restore at the recorded position into a **new child branch**. Verify the parent, position and new branch ID before using it. Never restore over the source. A point-in-time child is a rehearsal, not an independent production backup.
3. Confirm the restored workspace has its old name and the later board is absent. Compare all product tables and identify the expected differences. Replay only the two fixture changes on the child in one transaction, checking the previous values and preserving the new ID, owner and timestamps. Stop on any unexpected difference. Recompare both branches after commit and check that both boards resolve under the same owner.
4. Dispose of the test data and expire the temporary child. A production recovery must separately reconcile newly registered identities, session state, uploads and subsequent writes before reopening access.

### Rollback and account recovery

1. On an ownership discrepancy, missing records or sustained login failures, close both entry points and pause writes. Preserve a new recovery point and changes since cutover. Roll back an uncommitted migration in its transaction. Keep both sets of IDs after commit.
2. Restore the prior app pair and environment versions together only once the original client can safely read the schema. It expects non-null Clerk IDs. Isolate Better Auth-only accounts and reconcile new writes before any switch back. If compatibility is uncertain, keep maintenance mode and repair forward. Compare a restored copy separately. Never overwrite newer work or drop identity mappings. Keep old deletion webhooks disabled.
3. For a failed mapping, roll back the transaction. Check the local owner and provider subject independently. Stop on conflicting identities. An inbox reset alone cannot authorize a transfer.
