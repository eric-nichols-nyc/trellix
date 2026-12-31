#!/usr/bin/env bash
# Run from the repository root with Node 24, pnpm, OpenSSL 3 and PostgreSQL tools.
set -euo pipefail
api_pid= auth_pid= web=
mkdir -p out
trial=$(mktemp -d "$PWD/out/trial.XXXXXX")
cleanup() {
  for pid in "$api_pid" "$auth_pid"; do
    if [[ -n "$pid" ]]; then
      kill "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
    fi
  done
  if [[ -f "$trial/db/postmaster.pid" ]]; then pg_ctl -D "$trial/db" -m fast -w stop; fi
  rm -rf "$trial" "$web"
}
trap cleanup EXIT
web=$(mktemp -d "$PWD/out/web.XXXXXX")

port() {
  node -e 'const s = require("net").createServer().listen(0, "127.0.0.1", () => { console.log(s.address().port); s.close() })'
}
unset PGHOSTADDR PGSERVICE VERCEL NODE_ENV
PGPORT=$(port)
export PGPORT PGUSER=trial PGHOST=127.0.0.1 PGDATABASE=roadmap_test
PGPASSWORD=$(openssl rand -hex 24)
export PGPASSWORD
initdb -U trial -D "$trial/db" -A scram-sha-256 --pwfile=<(echo "$PGPASSWORD") >/dev/null
pg_ctl -D "$trial/db" -l "$trial/postgres.log" -o "-p $PGPORT -h 127.0.0.1 -k ''" -w start
createdb roadmap_test
export DATABASE_URL="postgresql://trial:$PGPASSWORD@localhost:$PGPORT/roadmap_test"
export ROADMAP_TEST_DATABASE_URL="$DATABASE_URL"
pnpm --filter api db:push
pnpm --filter api test

export TRIAL_OWNER=$(node -p 'crypto.randomUUID()') TRIAL_OTHER=$(node -p 'crypto.randomUUID()')
psql -X -v ON_ERROR_STOP=1 <<SQL
CREATE SCHEMA neon_auth;
CREATE TABLE neon_auth."user" (id uuid PRIMARY KEY, email text, name text, image text, banned boolean);
INSERT INTO neon_auth."user" (id, email, name)
SELECT id, id || '@example.invalid', 'Trial Owner' FROM unnest(ARRAY['$TRIAL_OWNER','$TRIAL_OTHER']::uuid[]) id;
SQL

export PORT=$(port) E2E_PORT=$(port)
export API_URL="http://127.0.0.1:$PORT" APP_ORIGIN="http://localhost:$E2E_PORT"
export NEXT_PUBLIC_API_URL="$API_URL" TRELLIX_LOCAL_ROADMAP_ORIGIN="$APP_ORIGIN" TRELLIX_ROADMAP_TRIAL=1
export NEON_AUTH_BASE_URL="https://127.0.0.1:$(port)/auth" NEON_AUTH_COOKIE_SECRET=$(openssl rand -hex 32)
export NODE_EXTRA_CA_CERTS="$trial/cert.pem"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 1 -subj /CN=127.0.0.1 \
  -addext subjectAltName=IP:127.0.0.1 -keyout "$trial/key.pem" -out "$NODE_EXTRA_CA_CERTS"
node apps/api/scripts/roadmap-test-auth.mjs "$trial/key.pem" &
auth_pid=$!
# Keep the running API's dist directory intact.
pnpm --filter api exec tsc --outDir "$trial/dist"
ln -s "$PWD/apps/api/package.json" "$trial/package.json"
ln -s "$PWD/apps/api/generated" "$trial/generated"
ln -s "$PWD/apps/api/node_modules" "$trial/node_modules"
NODE_ENV=development CLOUDINARY_URL=cloudinary://test:test@invalid node "$trial/dist/main.js" >"$trial/api.log" 2>&1 &
api_pid=$!
if ! curl -fs --retry 10 --retry-connrefused --retry-delay 1 "$API_URL/api/health" >/dev/null; then
  tail -20 "$trial/api.log"
  exit 1
fi
kill -0 "$api_pid" "$auth_pid"
unset DATABASE_URL ROADMAP_TEST_DATABASE_URL PGPASSWORD PORT

# Give Next its own .next lock and cache, even if this checkout is serving a board.
cp -R apps/app/{app,components,e2e,hooks,lib,public,queries,types,env.ts,next.config.ts,package.json,playwright.config.ts,postcss.config.mjs,proxy.ts,tsconfig.json} "$web/"
ln -s "$PWD/apps/app/node_modules" "$web/node_modules"
CI=1 NODE_OPTIONS=--no-experimental-strip-types pnpm --dir "$web" test:e2e \
  --project=chromium --timeout=60000 --retries=0 --reporter=list "$@"
