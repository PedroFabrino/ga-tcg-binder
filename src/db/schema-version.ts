import { client } from "./index";
import { runMigrations, SCHEMA_VERSION } from "./init";

async function readStoredVersion(customClient: typeof client): Promise<number> {
  try {
    const result = await customClient.execute(
      "SELECT `value` FROM `schema_meta` WHERE `key` = 'schema_version';"
    );
    return Number(result.rows[0]?.value ?? 0);
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (msg.includes("no such table")) return 0;
    throw err;
  }
}

/**
 * Runs the idempotent migrations when the database's stored schema version is
 * older than the deployed code's, so a deploy never serves code ahead of its
 * schema. Costs one query when the database is current. Returns whether it migrated.
 */
export async function ensureSchemaCurrent(customClient: typeof client = client): Promise<boolean> {
  const stored = await readStoredVersion(customClient);
  if (stored >= SCHEMA_VERSION) return false;
  console.warn(`[migrations] Database schema v${stored} is behind v${SCHEMA_VERSION}; running migrations.`);
  await runMigrations(customClient);
  return true;
}
