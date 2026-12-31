import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3158";

export default defineConfig({
  testMatch: "covers.check.ts",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: { baseURL, actionTimeout: 12_000, screenshot: "only-on-failure" },
  webServer: {
    command:
      "node ../../node_modules/next/dist/bin/next dev . --hostname 127.0.0.1 -p 3158",
    env: { NEXT_PUBLIC_API_URL: "/backend", NEXT_TELEMETRY_DISABLED: "1" },
    // Set DEBUG=pw:webserver to include Next compilation warnings.
    stderr: process.env.DEBUG ? "pipe" : "ignore",
    url: baseURL,
    reuseExistingServer: false,
  },
});
