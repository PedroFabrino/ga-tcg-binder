export const EMBEDDED_MIGRATION_FEATURES_SQL = `
CREATE TABLE IF NOT EXISTS \`market_stores\` (
	\`id\` text PRIMARY KEY NOT NULL,
	\`platform\` text NOT NULL,
	\`name\` text NOT NULL,
	\`base_url\` text NOT NULL,
	\`tcg_id\` text,
	\`enabled\` integer DEFAULT true NOT NULL,
	\`last_count\` integer,
	\`last_count_checked_at\` integer,
	\`last_full_scan_at\` integer,
	\`last_latest_card_ref_id\` text,
	\`last_notified_at\` integer,
	\`updated_at\` integer DEFAULT (strftime('%s', 'now'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`market_cards\` (
	\`id\` text PRIMARY KEY NOT NULL,
	\`store_id\` text NOT NULL,
	\`card_slug\` text,
	\`edition_id\` text,
	\`raw_name\` text NOT NULL,
	\`card_name\` text NOT NULL,
	\`set_prefix\` text NOT NULL,
	\`quantity\` integer DEFAULT 1 NOT NULL,
	\`price\` text DEFAULT 'R$ 0,00' NOT NULL,
	\`price_numeric\` real DEFAULT 0 NOT NULL,
	\`tcg_price\` text,
	\`tcg_price_numeric\` real,
	\`quality\` text DEFAULT 'NM' NOT NULL,
	\`is_foil\` integer DEFAULT false NOT NULL,
	\`item_id\` text,
	\`product_url\` text,
	\`vendor_name\` text,
	\`vendor_url\` text,
	\`first_seen_at\` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
	\`last_stocked_at\` integer,
	\`last_seen_at\` integer DEFAULT (strftime('%s', 'now')),
	\`updated_at\` integer DEFAULT (strftime('%s', 'now')),
	FOREIGN KEY (\`store_id\`) REFERENCES \`market_stores\`(\`id\`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (\`card_slug\`) REFERENCES \`cards\`(\`slug\`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (\`edition_id\`) REFERENCES \`card_editions\`(\`id\`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS \`market_cards_store_item_idx\` ON \`market_cards\` (\`store_id\`,\`item_id\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`market_cards_store_card_slug_idx\` ON \`market_cards\` (\`store_id\`,\`card_slug\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`market_cards_store_edition_idx\` ON \`market_cards\` (\`store_id\`,\`edition_id\`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`market_notifications\` (
	\`id\` text PRIMARY KEY NOT NULL,
	\`store_id\` text NOT NULL,
	\`card_name\` text NOT NULL,
	\`set_prefix\` text NOT NULL,
	\`collector_number\` text NOT NULL,
	\`is_foil\` integer DEFAULT 0 NOT NULL,
	\`price\` text NOT NULL,
	\`ref_id\` text NOT NULL,
	\`image_url\` text,
	\`detected_at\` integer NOT NULL,
	\`sent_at\` integer,
	\`message_id\` text,
	\`created_at\` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
	FOREIGN KEY (\`store_id\`) REFERENCES \`market_stores\`(\`id\`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`notification_deliveries\` (
	\`notification_id\` text NOT NULL,
	\`destination\` text NOT NULL,
	\`delivered_at\` integer NOT NULL,
	\`message_id\` text,
	PRIMARY KEY (\`notification_id\`, \`destination\`),
	FOREIGN KEY (\`notification_id\`) REFERENCES \`market_notifications\`(\`id\`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`deal_alert_messages\` (
	\`destination\` text NOT NULL,
	\`recipient_id\` text NOT NULL,
	\`channel_id\` text NOT NULL,
	\`message_id\` text NOT NULL,
	\`last_listing_keys\` text DEFAULT '[]' NOT NULL,
	\`updated_at\` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
	PRIMARY KEY (\`destination\`, \`recipient_id\`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`collector_identities\` (
	\`id\` text PRIMARY KEY NOT NULL,
	\`collector_id\` text NOT NULL,
	\`provider\` text NOT NULL,
	\`provider_user_id\` text NOT NULL,
	\`provider_username\` text,
	\`wantlist_notifications_enabled\` integer DEFAULT 0 NOT NULL,
	\`deal_alert_mode\` text DEFAULT 'all' NOT NULL,
	\`linked_at\` integer NOT NULL,
	\`created_at\` integer DEFAULT (strftime('%s', 'now')),
	FOREIGN KEY (\`collector_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS \`collector_identities_provider_user_idx\` ON \`collector_identities\` (\`provider\`, \`provider_user_id\`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`collector_pairing_tokens\` (
	\`id\` text PRIMARY KEY NOT NULL,
	\`collector_id\` text NOT NULL,
	\`token\` text NOT NULL UNIQUE,
	\`expires_at\` integer NOT NULL,
	\`used_at\` integer,
	\`created_at\` integer DEFAULT (strftime('%s', 'now')),
	FOREIGN KEY (\`collector_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`collector_wants\` (
	\`id\` text PRIMARY KEY NOT NULL,
	\`collector_id\` text NOT NULL,
	\`card_slug\` text NOT NULL,
	\`edition_id\` text,
	\`desired_quantity\` integer DEFAULT 1 NOT NULL,
	\`foil\` integer,
	\`target_max_price\` real,
	\`source\` text DEFAULT 'manual' NOT NULL,
	\`created_at\` integer DEFAULT (strftime('%s', 'now')),
	\`updated_at\` integer DEFAULT (strftime('%s', 'now')),
	FOREIGN KEY (\`collector_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (\`card_slug\`) REFERENCES \`cards\`(\`slug\`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (\`edition_id\`) REFERENCES \`card_editions\`(\`id\`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS \`collector_wants_collector_card_edition_foil_idx\` ON \`collector_wants\` (\`collector_id\`, \`card_slug\`, \`edition_id\`, \`foil\`);
--> statement-breakpoint
INSERT OR IGNORE INTO \`notification_deliveries\` (\`notification_id\`, \`destination\`, \`delivered_at\`)
SELECT mn.\`id\`, 'discord', COALESCE(mn.\`sent_at\`, mn.\`detected_at\`)
FROM \`market_notifications\` mn
WHERE NOT EXISTS (
	SELECT 1 FROM \`notification_deliveries\` nd
	WHERE nd.\`notification_id\` = mn.\`id\` AND nd.\`destination\` = 'discord'
);
--> statement-breakpoint
INSERT OR IGNORE INTO \`market_stores\` (\`id\`, \`platform\`, \`name\`, \`base_url\`, \`tcg_id\`, \`enabled\`)
VALUES ('myp', 'myp', 'MyP Cards', 'https://mypcards.com', 'grandarchive', 1);
--> statement-breakpoint
INSERT OR IGNORE INTO \`market_cards\` (
	\`id\`,
	\`store_id\`,
	\`card_slug\`,
	\`edition_id\`,
	\`raw_name\`,
	\`card_name\`,
	\`set_prefix\`,
	\`quantity\`,
	\`price\`,
	\`price_numeric\`,
	\`tcg_price\`,
	\`tcg_price_numeric\`,
	\`quality\`,
	\`is_foil\`,
	\`item_id\`,
	\`product_url\`,
	\`vendor_name\`,
	\`vendor_url\`,
	\`updated_at\`
)
SELECT
	\`id\`,
	'myp',
	\`card_slug\`,
	\`edition_id\`,
	\`raw_name\`,
	\`card_name\`,
	\`set_prefix\`,
	\`quantity\`,
	\`price\`,
	\`price_numeric\`,
	\`tcg_price\`,
	\`tcg_price_numeric\`,
	'NM',
	\`is_foil\`,
	\`myp_item_id\`,
	\`myp_product_url\`,
	\`vendor_name\`,
	\`vendor_url\`,
	\`updated_at\`
FROM \`myp_market_cards\`;
--> statement-breakpoint
DROP TABLE IF EXISTS \`myp_market_cards\`;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`featured_set_groups\` (
\`uuid\` text PRIMARY KEY NOT NULL,
\`name\` text NOT NULL,
\`slug\` text NOT NULL,
\`image_url\` text DEFAULT '' NOT NULL,
\`sort_order\` integer DEFAULT 0 NOT NULL,
\`created_at\` integer DEFAULT (strftime('%s', 'now')),
\`updated_at\` integer DEFAULT (strftime('%s', 'now'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS \`idx_featured_set_groups_slug\` ON \`featured_set_groups\` (\`slug\`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`set_definitions\` (
\`id\` text PRIMARY KEY NOT NULL,
\`group_uuid\` text NOT NULL,
\`prefix\` text NOT NULL,
\`name\` text NOT NULL,
\`language\` text DEFAULT 'EN' NOT NULL,
\`release_date\` text DEFAULT '' NOT NULL,
\`created_at\` integer DEFAULT (strftime('%s', 'now')),
\`updated_at\` integer DEFAULT (strftime('%s', 'now')),
FOREIGN KEY (\`group_uuid\`) REFERENCES \`featured_set_groups\`(\`uuid\`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`idx_set_definitions_group_uuid\` ON \`set_definitions\` (\`group_uuid\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`idx_set_definitions_prefix\` ON \`set_definitions\` (\`prefix\`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`root_bot_installs\` (
  \`app_id\` text NOT NULL,
  \`community_id\` text NOT NULL,
  \`token_hash\` text NOT NULL,
  \`created_at\` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
  \`revoked_at\` integer,
  PRIMARY KEY (\`app_id\`, \`community_id\`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS \`root_bot_installs_token_hash_idx\` ON \`root_bot_installs\` (\`token_hash\`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`root_community_identities\` (
  \`community_id\` text NOT NULL,
  \`provider_user_id\` text NOT NULL,
  \`created_at\` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
  PRIMARY KEY (\`community_id\`, \`provider_user_id\`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`root_bot_diagnostics\` (
  \`id\` text PRIMARY KEY NOT NULL,
  \`community_id\` text NOT NULL,
  \`stage\` text NOT NULL,
  \`message\` text,
  \`created_at\` integer DEFAULT (strftime('%s', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`card_editions_card_slug_idx\` ON \`card_editions\` (\`card_slug\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`card_editions_set_prefix_idx\` ON \`card_editions\` (\`set_prefix\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`card_circulations_edition_id_idx\` ON \`card_circulations\` (\`edition_id\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`decks_user_id_idx\` ON \`decks\` (\`user_id\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`deck_cards_deck_id_idx\` ON \`deck_cards\` (\`deck_id\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`deck_cards_card_slug_idx\` ON \`deck_cards\` (\`card_slug\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`myp_cards_user_id_idx\` ON \`myp_cards\` (\`user_id\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`myp_cards_card_slug_idx\` ON \`myp_cards\` (\`card_slug\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`market_cards_card_slug_idx\` ON \`market_cards\` (\`card_slug\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`market_cards_store_quantity_idx\` ON \`market_cards\` (\`store_id\`, \`quantity\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`market_cards_quantity_idx\` ON \`market_cards\` (\`quantity\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`market_notifications_created_at_idx\` ON \`market_notifications\` (\`created_at\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`market_notifications_sent_at_idx\` ON \`market_notifications\` (\`sent_at\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`notification_deliveries_dest_notif_idx\` ON \`notification_deliveries\` (\`destination\`, \`notification_id\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`fulfillment_order_printings_order_id_idx\` ON \`fulfillment_order_printings\` (\`fulfillment_order_id\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`collector_identities_collector_id_idx\` ON \`collector_identities\` (\`collector_id\`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS \`card_edition_faces\` (
	\`id\` text PRIMARY KEY NOT NULL,
	\`edition_id\` text NOT NULL,
	\`card_slug\` text NOT NULL,
	\`orientation\` text DEFAULT 'back' NOT NULL,
	\`name\` text NOT NULL,
	\`face_slug\` text,
	\`effect\` text,
	\`image_url\` text NOT NULL,
	FOREIGN KEY (\`edition_id\`) REFERENCES \`card_editions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (\`card_slug\`) REFERENCES \`cards\`(\`slug\`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`card_edition_faces_edition_id_idx\` ON \`card_edition_faces\` (\`edition_id\`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS \`card_edition_faces_card_slug_idx\` ON \`card_edition_faces\` (\`card_slug\`);
`;
