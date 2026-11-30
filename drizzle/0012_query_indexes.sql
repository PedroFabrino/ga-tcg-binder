CREATE INDEX IF NOT EXISTS `card_editions_card_slug_idx` ON `card_editions` (`card_slug`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `card_editions_set_prefix_idx` ON `card_editions` (`set_prefix`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `card_circulations_edition_id_idx` ON `card_circulations` (`edition_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `decks_user_id_idx` ON `decks` (`user_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `deck_cards_deck_id_idx` ON `deck_cards` (`deck_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `deck_cards_card_slug_idx` ON `deck_cards` (`card_slug`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `myp_cards_user_id_idx` ON `myp_cards` (`user_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `myp_cards_card_slug_idx` ON `myp_cards` (`card_slug`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `market_cards_card_slug_idx` ON `market_cards` (`card_slug`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `market_cards_store_quantity_idx` ON `market_cards` (`store_id`, `quantity`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `market_cards_quantity_idx` ON `market_cards` (`quantity`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `market_notifications_created_at_idx` ON `market_notifications` (`created_at`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `market_notifications_sent_at_idx` ON `market_notifications` (`sent_at`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `notification_deliveries_dest_notif_idx` ON `notification_deliveries` (`destination`, `notification_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `fulfillment_order_printings_order_id_idx` ON `fulfillment_order_printings` (`fulfillment_order_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `collector_identities_collector_id_idx` ON `collector_identities` (`collector_id`);
