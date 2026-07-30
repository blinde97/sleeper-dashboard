// Applies the generated drizzle migrations to the local PGlite (file-backed)
// database. Only relevant when DATABASE_URL=file:... -- production
// (Postgres/Neon) is migrated with `npm run db:push` instead.
import "dotenv/config";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.startsWith("file:")) {
    console.log("DATABASE_URL is not a local file: url, nothing to do.");
    return;
  }
  const client = new PGlite(url.slice("file:".length));
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Local database migrated.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
