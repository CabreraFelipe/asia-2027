CREATE TABLE `coach_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`day` text NOT NULL,
	`kcal` integer NOT NULL,
	`protein` integer NOT NULL,
	`reason` text NOT NULL,
	`adjusted` integer NOT NULL,
	`status` text NOT NULL,
	`prev_kcal` integer,
	`prev_protein` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `coach_user_day` ON `coach_proposals` (`user_id`,`day`);--> statement-breakpoint
CREATE INDEX `coach_day` ON `coach_proposals` (`day`);--> statement-breakpoint
ALTER TABLE `user_settings` ADD `sex` text;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `birth_year` integer;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `activity` text;--> statement-breakpoint
ALTER TABLE `user_settings` ADD `goal_direction` text;