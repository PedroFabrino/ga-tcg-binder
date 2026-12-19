import { describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { SCHEMA_VERSION } from "../init";
import { ensureSchemaCurrent } from "../schema-version";

describe("ensureSchemaCurrent", () => {
  it("migrates a database with no schema version yet, then does nothing", async () => {
    const client = createClient({ url: ":memory:" });

    expect(await ensureSchemaCurrent(client)).toBe(true);
    const tables = await client.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'card_edition_faces';");
    expect(tables.rows).toHaveLength(1);
    const version = await client.execute("SELECT value FROM schema_meta WHERE key = 'schema_version';");
    expect(Number(version.rows[0].value)).toBe(SCHEMA_VERSION);

    expect(await ensureSchemaCurrent(client)).toBe(false);
  });

  it("adds columns missing from an older database, such as decks.cards_version", async () => {
    const client = createClient({ url: ":memory:" });
    expect(await ensureSchemaCurrent(client)).toBe(true);
    await client.execute("ALTER TABLE `decks` DROP COLUMN `cards_version`;");
    await client.execute("UPDATE `schema_meta` SET `value` = 14 WHERE `key` = 'schema_version';");

    expect(await ensureSchemaCurrent(client)).toBe(true);
    const columns = await client.execute("PRAGMA table_info(`decks`);");
    expect(columns.rows.map((r) => r.name)).toContain("cards_version");
  });
});
