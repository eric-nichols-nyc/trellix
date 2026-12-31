import express, { type Express } from "express";

// A 1 MiB document can expand in JSON. Mount the parser on these POST routes.
// Using app.use(path, jsonParser) prevents Nest from registering its default
// JSON parser on unrelated routes because it detects middleware by name.
export function registerImportParser(app: Express) {
  app.post(
    ["/api/roadmaps/import", "/api/roadmaps/connect", "/api/roadmaps/:id/sync"],
    express.json({ limit: "2mb" })
  );
}
