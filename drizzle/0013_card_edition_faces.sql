CREATE TABLE IF NOT EXISTS `card_edition_faces` (
	`id` text PRIMARY KEY NOT NULL,
	`edition_id` text NOT NULL,
	`card_slug` text NOT NULL,
	`orientation` text DEFAULT 'back' NOT NULL,
	`name` text NOT NULL,
	`face_slug` text,
	`effect` text,
	`image_url` text NOT NULL,
	FOREIGN KEY (`edition_id`) REFERENCES `card_editions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`card_slug`) REFERENCES `cards`(`slug`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `card_edition_faces_edition_id_idx` ON `card_edition_faces` (`edition_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `card_edition_faces_card_slug_idx` ON `card_edition_faces` (`card_slug`);
