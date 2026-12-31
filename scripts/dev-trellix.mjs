import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { parseEnv } from "node:util";

function settings(path) {
  const file = existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
  return { ...file, ...process.env };
}

const api = settings("apps/api/.env");
const app = settings("apps/app/.env.local");
const origin = api.APP_ORIGIN ?? "http://localhost:3005";
const apiPort = api.PORT ?? "3001";
const appPort = /^http:\/\/localhost:([1-9]\d{0,4})$/.exec(origin)?.[1];
const apiUrl = `http://127.0.0.1:${apiPort}`;

function fail(message) {
  console.error(`Trellix: ${message}`);
  process.exit(1);
}

if (
  api.VERCEL ||
  app.VERCEL ||
  !appPort ||
  !/^[1-9]\d{0,4}$/.test(apiPort) ||
  appPort === apiPort ||
  !URL.canParse(origin) ||
  !URL.canParse(apiUrl)
) {
  fail(
    "Use APP_ORIGIN=http://localhost:<port> and a different local API PORT."
  );
}

for (const config of [app, api]) {
  const local = config.TRELLIX_LOCAL_ROADMAP_ORIGIN;
  if (local && local !== origin) {
    fail("TRELLIX_LOCAL_ROADMAP_ORIGIN must match APP_ORIGIN.");
  }
}

if (app.NEON_AUTH_BASE_URL !== api.NEON_AUTH_BASE_URL) {
  fail("Set the same NEON_AUTH_BASE_URL in both workspaces.");
}

// Check both ports before either watcher can connect to another checkout.
// On macOS a wildcard bind can succeed while a loopback address is busy.
for (const [port, host] of [
  [appPort, "localhost"],
  [apiPort, "127.0.0.1"],
]) {
  const server = createServer().listen(Number(port), host);
  try {
    await once(server, "listening");
  } catch {
    fail(
      `Port ${port} unavailable. Choose free ports with APP_ORIGIN and PORT.`
    );
  }
  server.close();
}

console.log(`Trellix in ${process.cwd()}\nApp ${origin}   API ${apiUrl}`);

// Keep both watchers in the foreground so Ctrl+C reaches their children too.
const result = spawnSync(
  "pnpm",
  ["--filter", "api", "--filter", "app", "--parallel", "run", "start:dev"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "development",
      APP_ORIGIN: origin,
      PORT: apiPort,
      API_URL: apiUrl,
      NEXT_PUBLIC_API_URL: apiUrl,
    },
  }
);
process.exitCode = result.status ?? 1;
