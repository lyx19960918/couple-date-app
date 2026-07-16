CREATE TABLE `couple_milestones` (
	`couple_id` text PRIMARY KEY NOT NULL,
	`anniversary_date` text NOT NULL,
	`updated_by` text,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`couple_id`) REFERENCES `couples`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `daily_answers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`couple_id` text NOT NULL,
	`user_id` text NOT NULL,
	`answer_date` text NOT NULL,
	`question_id` integer NOT NULL,
	`answer` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`couple_id`) REFERENCES `couples`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `answers_space_user_date_idx` ON `daily_answers` (`couple_id`,`user_id`,`answer_date`);--> statement-breakpoint
CREATE INDEX `answers_space_date_idx` ON `daily_answers` (`couple_id`,`answer_date`);--> statement-breakpoint
CREATE TABLE `mood_checkins` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`couple_id` text NOT NULL,
	`user_id` text NOT NULL,
	`checkin_date` text NOT NULL,
	`mood` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`couple_id`) REFERENCES `couples`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mood_space_user_date_idx` ON `mood_checkins` (`couple_id`,`user_id`,`checkin_date`);--> statement-breakpoint
CREATE INDEX `mood_space_date_idx` ON `mood_checkins` (`couple_id`,`checkin_date`);--> statement-breakpoint
CREATE TABLE `wishlist_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`couple_id` text NOT NULL,
	`created_by` text,
	`category` text NOT NULL,
	`title` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`couple_id`) REFERENCES `couples`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `wishlist_space_created_idx` ON `wishlist_items` (`couple_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `wishlist_votes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`item_id` integer NOT NULL,
	`user_id` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `wishlist_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `wishlist_votes_item_user_idx` ON `wishlist_votes` (`item_id`,`user_id`);