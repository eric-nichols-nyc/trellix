# Moving Trellix accounts to Better Auth

Trellix uses Neon-managed Better Auth. Next.js handles sign-in and cookies. Nest verifies the resulting JWT and checks the current managed identity before using the existing local owner ID. No reset, password export or Clerk deletion is required.

## Set up an isolated branch

1. Branch a database that already contains the product schema. Enable Better Auth on the **child branch**. Enable email and password, require verified email, and revoke sessions on password reset. The form requests email verification and recovery codes through [Neon email OTP](https://neon.com/docs/auth/guides/plugins/email-otp). Configure Google and email delivery for the target environment. Allow localhost only for development.
2. Confirm the selected Neon branch ID with `SELECT current_setting('neon.branch_id')` and compare it with the branch in the dashboard. Check the database name, existing columns and migration history. Confirm the API role can read and lock `neon_auth."user"` and remove a disposable identity. Do not grant these privileges to a browser role.
3. On an existing schema, review and apply [the identity migration](../prisma/migrations/20261230000000_better_auth_identity/migration.sql) once in a transaction. It makes the legacy ID optional and adds a unique nullable UUID. Existing ownership and data remain in place. If applied manually, verify both fields and the unique index before recording it with `pnpm --filter api exec prisma migrate resolve --applied 20261230000000_better_auth_identity`. Older migrations only cover part of the schema. Do not replay them blindly.
4. Configure the [API](../.env.example) and [frontend](../../app/.env.example) from their examples. Both need the **same** branch-specific `NEON_AUTH_BASE_URL` ending in `/auth`. Use the branch's pooled connection for Nest. Generate an independent random cookie secret of at least 32 characters for each environment. Never put private configuration in a public variable.
5. Run `pnpm --filter api db:generate`, then start both apps. To run alongside the original checkout, use `PORT=3003` and `APP_ORIGIN=http://localhost:3006` for Nest, and set both frontend API origins to `http://localhost:3003`. Run `pnpm --filter api dev` and `pnpm --filter app exec next dev -p 3006 --hostname localhost` in separate terminals. Use `E2E_PORT=3006 pnpm --filter app test:e2e` for public browser checks.

## Keep an existing workspace

- Configure the API's optional `LEGACY_ISSUER` with the previous Clerk issuer and `LEGACY_ORIGIN` with the exact original frontend origin. These public identifiers pin signature verification. Omit both when the migration window closes.
- Sign in to the original app in another tab on the **same hostname**. For example, keep the original app open at `localhost:3005` and the new app at `localhost:3006`. Sign up through Better Auth with the same email and choose a new password or use Google. Verify the email. Select **Link my accounts** in the new app while the original session is fresh.
- Next.js reads the previous session cookie on a same-origin POST. Nest independently verifies both tokens, requires the previous subject to match the unlinked local record and checks the verified email. A single conditional update attaches the new identity. Email alone cannot authorize a transfer. A conflict leaves the account unchanged. Separate preview hostnames do not automatically share cookies. Do not copy tokens between sites.
- Check that the original workspace, boards and cards reopen under the same local UUID and that a second account cannot access them. Keep the legacy mapping through the rollback window. Deleting the new account from Settings permanently deletes its Trellix data.

## Vercel rollout and rollback

Nest runs as CommonJS. Keep the native dynamic import of `jose` in `AuthService` and the inherited NodeNext module settings. To reproduce Vercel’s module loading locally, build the API and run `pnpm --filter api exec node --no-experimental-require-module dist/main.js` on a free port. Verify `GET /api/health` returns 200 and an unauthenticated `GET /api/workspaces/mine` returns 401. A successful build alone does not exercise function startup.

Use separate preview configuration for the frontend and API. Set the API origin in both Next.js URL variables before building. Set Nest's `APP_ORIGIN` and the allowed auth redirect origin to the exact preview frontend origin. Use a stable, approved hostname for migration. Check that deployment protection permits the intended server and browser traffic. Never put a protection bypass secret in the browser.

Test cold start, email delivery, recovery, Google callback, session restore, sign-out and direct browser writes. Test both owners, including anonymous denial and rejected cross-owner deletion. Verify the retired webhook path returns 404. A signed bearer token can outlive sign-out until expiry (15 minutes observed on the development branch). Removing the managed identity blocks it immediately.

Before switching live traffic, take a recovery point, repeat the rehearsal on a fresh branch and disable deliveries to **every** old Clerk webhook receiver that can write to the target database. Keep the original identities until the rollback window closes and all mappings have been verified. A live account cutover is a separate operation.

For rollback, pause registration and writes, preserve any new Better Auth-only users and reconcile changes since cutover. Restore the prior app pair only for users with retained Clerk mappings and a compatible schema. The old client assumes a non-null legacy ID. Keep deletion webhooks disabled. Do not drop mappings or restore over new work.
