import { runMigrations } from "../src/db/init";
import { db } from "../src/db";
import { ensureDefaultUserAndSeed } from "../src/services/seed";
import { runMarketSync } from "../src/services/market-sync-runner";

function readStoreIdArgument(args: string[]): string | undefined {
  const storeFlagIndex = args.indexOf("--store");

  if (storeFlagIndex === -1) {
    return undefined;
  }

  const storeId = args[storeFlagIndex + 1];

  if (!storeId || storeId.startsWith("--")) {
    throw new Error("Expected a store id after --store");
  }

  return storeId;
}

function readExcludeStoresArgument(args: string[]): string[] {
  const flagIndex = args.indexOf("--exclude-stores");
  if (flagIndex === -1) {
    return [];
  }
  const raw = args[flagIndex + 1];
  if (!raw || raw.startsWith("--")) {
    throw new Error("Expected a comma-separated store id list after --exclude-stores");
  }
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

async function main() {
  if (process.env.SKIP_DB_INIT !== "1") {
    console.log("=== Initializing Database Schema & Stores ===");
    await runMigrations();
    await ensureDefaultUserAndSeed(db);
    console.log("Schema initialized successfully.");
  }

  const args = process.argv.slice(2);
  const requestedStoreId = readStoreIdArgument(args);
  const excludeStoreIds = readExcludeStoresArgument(args);
  await runMarketSync({
    storeId: requestedStoreId,
    excludeStoreIds,
    database: db,
  });
}

main().catch((err) => {
  console.error("Error during marketplace sync:", err);
  process.exit(1);
});
