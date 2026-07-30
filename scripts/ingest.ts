// CLI entry point: `npm run ingest`. All the actual logic lives in
// src/lib/ingest.ts, shared with the /api/cron/refresh route.
import "dotenv/config";
import { resolveWuhanChain, ingestLeague, ingestAll } from "../src/lib/ingest";

// re-exported for scripts/verify.ts
export { resolveWuhanChain, ingestLeague };

async function main() {
  console.log("Ingesting the full Wuhan Fantasy Football Club history...");
  const chain = await ingestAll();
  console.log(`\nDone. Seasons ingested: ${chain.map((l) => l.season).join(", ")}`);
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
