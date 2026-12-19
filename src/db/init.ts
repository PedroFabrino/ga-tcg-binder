import fs from "fs";
import path from "path";
import { client } from "./index";
import { migrateDeckSectionsAndPriorities } from "./deck-sections-migration";
import { migrateDeckCardsUniqueZone } from "./deck-cards-unique-migration";
import { EMBEDDED_MIGRATION_CORE_SQL } from "./embedded-migrations-core";
import { EMBEDDED_MIGRATION_FEATURES_SQL } from "./embedded-migrations-features";

export { migrateDeckSectionsAndPriorities };

const EMBEDDED_MIGRATION_SQL = `${EMBEDDED_MIGRATION_CORE_SQL}\n--> statement-breakpoint\n${EMBEDDED_MIGRATION_FEATURES_SQL}`;

/**
 * Bump whenever a migration is added (a new drizzle/*.sql file, an ALTER
 * column, or a migration function below). Deployed servers compare it with the
 * version stored in `schema_meta` and run these idempotent migrations once
 * when the database is behind (see schema-version.ts).
 */
export const SCHEMA_VERSION = 15;

let defaultClientMigrationsPromise: Promise<void> | null = null;

export async function runMigrations(customClient?: any) {
  if (customClient) {
    return doRunMigrations(customClient);
  }
  if (!defaultClientMigrationsPromise) {
    defaultClientMigrationsPromise = doRunMigrations(client).catch((err) => {
      defaultClientMigrationsPromise = null;
      throw err;
    });
  }
  return defaultClientMigrationsPromise;
}

async function doRunMigrations(customClient: typeof client) {
  let sqlContent = EMBEDDED_MIGRATION_SQL;
  try {
    const drizzleDir = path.join(process.cwd(), "drizzle");
    if (fs.existsSync(drizzleDir)) {
      const sqlFiles = fs
        .readdirSync(drizzleDir)
        .filter((file) => file.endsWith(".sql"))
        .sort();
      if (sqlFiles.length > 0) {
        sqlContent = sqlFiles
          .map((file) => fs.readFileSync(path.join(drizzleDir, file), "utf-8"))
          .join("\n--> statement-breakpoint\n");
      }
    }
  } catch {
    // Fall back to EMBEDDED_MIGRATION_SQL in serverless / restricted environments
  }

  const statements = sqlContent
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const statement of statements) {
    // Ensure all CREATE statements are IF NOT EXISTS for idempotency
    const idempotentStmt = statement
      .replace(/^CREATE TABLE\s+(?!IF NOT EXISTS\s)/i, "CREATE TABLE IF NOT EXISTS ")
      .replace(/^CREATE UNIQUE INDEX\s+(?!IF NOT EXISTS\s)/i, "CREATE UNIQUE INDEX IF NOT EXISTS ")
      .replace(/^CREATE INDEX\s+(?!IF NOT EXISTS\s)/i, "CREATE INDEX IF NOT EXISTS ");

    try {
      await customClient.execute(idempotentStmt);
    } catch (err: any) {
      const msg = (err?.message || "").toLowerCase();
      if (msg.includes("already exists") || msg.includes("duplicate column")) {
        continue;
      }
      throw err;
    }
  }

  // Idempotent column migration for existing databases
  const alterColumns = [
    "ALTER TABLE `users` ADD COLUMN `myp_username` text;",
    "ALTER TABLE `users` ADD COLUMN `watchlist_policy_hard` integer DEFAULT 1 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `watchlist_policy_shared` integer DEFAULT 0 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `watchlist_policy_staples` integer DEFAULT 0 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `myp_login` text;",
    "ALTER TABLE `users` ADD COLUMN `myp_password_encrypted` text;",
    "ALTER TABLE `users` ADD COLUMN `seller_mode_enabled` integer DEFAULT 0 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `myp_auto_watchlist_enabled` integer DEFAULT 0 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `locale` text DEFAULT 'en' NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `watchlist_sync_token` text;",
    "ALTER TABLE `myp_watchlist` ADD COLUMN `myp_wishlist_item_id` text;",
    "ALTER TABLE `myp_watchlist` ADD COLUMN `synced_quantity` integer;",
    "ALTER TABLE `meta_archetypes` ADD COLUMN `element` text;",
    "ALTER TABLE `meta_archetypes` ADD COLUMN `signature_card_image_url` text;",
    "ALTER TABLE `meta_archetypes` ADD COLUMN `deck_count` integer DEFAULT 0;",
    "ALTER TABLE `meta_archetypes` ADD COLUMN `detail_url` text;",
    "ALTER TABLE `meta_archetypes` ADD COLUMN `sample_event_deck_url` text;",
    "ALTER TABLE `users` ADD COLUMN `superfrete_api_key_encrypted` text;",
    "ALTER TABLE `users` ADD COLUMN `shipping_package_preset` text DEFAULT 'standard-box' NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `shipping_package_height` real DEFAULT 2 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `shipping_package_width` real DEFAULT 21 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `shipping_package_length` real DEFAULT 30 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `shipping_package_base_weight` real DEFAULT 200 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `shipping_package_tape_weight` real DEFAULT 5 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `shipping_card_weight` real DEFAULT 3 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `slightly_overpriced_multiplier` real DEFAULT 1.2 NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `heavily_overpriced_multiplier` real DEFAULT 2.0 NOT NULL;",
    "ALTER TABLE `market_stores` ADD COLUMN `last_latest_card_ref_id` text;",
    "ALTER TABLE `market_stores` ADD COLUMN `last_notified_at` integer;",
    "ALTER TABLE `market_cards` ADD COLUMN `first_seen_at` integer DEFAULT 0 NOT NULL;",
    "ALTER TABLE `collector_identities` ADD COLUMN `wantlist_notifications_enabled` integer DEFAULT 0 NOT NULL;",
    "ALTER TABLE `collector_identities` ADD COLUMN `deal_alert_mode` text DEFAULT 'all' NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `hidden_set_uuids` text DEFAULT '[]' NOT NULL;",
    "ALTER TABLE `users` ADD COLUMN `wantlist_add_mode` text DEFAULT 'ask' NOT NULL;",
    "ALTER TABLE `decks` ADD COLUMN `section` text DEFAULT '4fun' NOT NULL;",
    "ALTER TABLE `decks` ADD COLUMN `priority` integer DEFAULT 0 NOT NULL;",
    "ALTER TABLE `decks` ADD COLUMN `cards_version` integer DEFAULT 0 NOT NULL;",
  ];

  for (const alterStmt of alterColumns) {
    try {
      await customClient.execute(alterStmt);
    } catch (err: any) {
      const msg = (err?.message || "").toLowerCase();
      if (!msg.includes("duplicate column")) {
        console.warn(`[migrations] ALTER column warning: ${(err as any)?.message || err}`);
      }
    }
  }

  // Only backfill last_stocked_at once when adding the column to avoid scanning market_cards on every startup.
  try {
    await customClient.execute(
      "ALTER TABLE `market_cards` ADD COLUMN `last_stocked_at` integer;"
    );
    await customClient.execute(
      "UPDATE `market_cards` SET `last_stocked_at` = `first_seen_at` WHERE `quantity` > 0 AND `last_stocked_at` IS NULL;"
    );
  } catch (err: any) {
    const msg = (err?.message || "").toLowerCase();
    if (!msg.includes("duplicate column")) {
      console.warn(`[migrations] ALTER column warning: ${(err as any)?.message || err}`);
    }
  }

  await migrateDealAlertMessagesShape(customClient);
  await migrateDeckSectionsAndPriorities(customClient);
  await migrateDeckCardsUniqueZone(customClient);
  await recordSchemaVersion(customClient);
}

async function recordSchemaVersion(customClient: typeof client) {
  await customClient.execute(
    "CREATE TABLE IF NOT EXISTS `schema_meta` (`key` text PRIMARY KEY NOT NULL, `value` integer NOT NULL);"
  );
  await customClient.execute({
    sql: "INSERT INTO `schema_meta` (`key`, `value`) VALUES ('schema_version', ?) ON CONFLICT(`key`) DO UPDATE SET `value` = excluded.`value`;",
    args: [SCHEMA_VERSION],
  });
}

/**
 * Rebuilds the legacy `discord_user_id`-keyed deal-alert table into the
 * destination-keyed shape `(destination, recipient_id)`. Idempotent: it does
 * nothing once the new shape is present, and back-fills existing Discord rows
 * with `destination = 'discord-dm'`.
 */
async function migrateDealAlertMessagesShape(customClient: typeof client) {
  let columns: string[] = [];
  try {
    const info = await customClient.execute(
      "PRAGMA table_info(`deal_alert_messages`);"
    );
    columns = info.rows.map((row) =>
      String((row as Record<string, unknown>).name ?? "")
    );
  } catch (err) {
    console.warn(
      "[migrations] Could not inspect deal_alert_messages:",
      err instanceof Error ? err.message : err
    );
    return;
  }

  if (columns.length === 0 || columns.includes("destination")) {
    return;
  }

  await customClient.execute(
    "ALTER TABLE `deal_alert_messages` RENAME TO `deal_alert_messages_legacy`;"
  );
  await customClient.execute(
    [
      "CREATE TABLE `deal_alert_messages` (",
      "\t`destination` text NOT NULL,",
      "\t`recipient_id` text NOT NULL,",
      "\t`channel_id` text NOT NULL,",
      "\t`message_id` text NOT NULL,",
      "\t`last_listing_keys` text DEFAULT '[]' NOT NULL,",
      "\t`updated_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL,",
      "\tPRIMARY KEY (`destination`, `recipient_id`)",
      ");",
    ].join("\n")
  );
  await customClient.execute(
    [
      "INSERT INTO `deal_alert_messages` (`destination`, `recipient_id`, `channel_id`, `message_id`, `last_listing_keys`, `updated_at`)",
      "SELECT 'discord-dm', `discord_user_id`, `channel_id`, `message_id`, `last_listing_keys`, `updated_at`",
      "FROM `deal_alert_messages_legacy`;",
    ].join("\n")
  );
  await customClient.execute("DROP TABLE `deal_alert_messages_legacy`;");
}
