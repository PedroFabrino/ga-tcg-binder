CREATE TABLE `notification_deliveries` (
	`notification_id` text NOT NULL,
	`destination` text NOT NULL,
	`delivered_at` integer NOT NULL,
	`message_id` text,
	PRIMARY KEY (`notification_id`, `destination`),
	FOREIGN KEY (`notification_id`) REFERENCES `market_notifications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT OR IGNORE INTO `notification_deliveries` (`notification_id`, `destination`, `delivered_at`)
SELECT mn.`id`, 'discord', COALESCE(mn.`sent_at`, mn.`detected_at`)
FROM `market_notifications` mn
WHERE NOT EXISTS (
	SELECT 1 FROM `notification_deliveries` nd
	WHERE nd.`notification_id` = mn.`id` AND nd.`destination` = 'discord'
);
