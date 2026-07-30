import "dotenv/config";
import * as schema from "./schema";

// Supports two modes, picked by the DATABASE_URL format:
//  - a real Postgres connection string (postgres://...), used in production
//    against Neon/Vercel Postgres, via the `postgres` (postgres.js) driver.
//  - "file:./some.db", used for zero-setup local development via PGlite
//    (an embedded, file-backed Postgres compiled to WASM -- same SQL engine,
//    no server to run). This is also how the ingestion script gets
//    exercised in this project's own test/verification pass.
async function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }

  if (url.startsWith("file:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const client = new PGlite(url.slice("file:".length));
    const db = drizzle(client, { schema });
    // Auto-migrate local dev databases so `npm run ingest` / `npm run dev`
    // work immediately on a fresh clone, no separate migrate step needed.
    await migrate(db, { migrationsFolder: "./drizzle" });
    return db;
  }

  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const client = postgres(url, { max: 5 });
  return drizzle(client, { schema });
}

// Cache the connection across hot reloads / repeated imports.
declare global {
  // eslint-disable-next-line no-var
  var __sleeperDb: ReturnType<typeof createDb> | undefined;
}

export function getDb() {
  if (!global.__sleeperDb) {
    global.__sleeperDb = createDb();
  }
  return global.__sleeperDb;
}
