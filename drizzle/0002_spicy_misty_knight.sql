CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_user_id_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE TABLE `couple_members` (
	`id` text PRIMARY KEY NOT NULL,
	`couple_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`joined_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`couple_id`) REFERENCES `couples`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `couple_members_user_idx` ON `couple_members` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `couple_members_role_idx` ON `couple_members` (`couple_id`,`role`);--> statement-breakpoint
CREATE INDEX `couple_members_couple_idx` ON `couple_members` (`couple_id`);--> statement-breakpoint
CREATE TABLE `couples` (
	`id` text PRIMARY KEY NOT NULL,
	`invite_code` text NOT NULL,
	`invite_active` integer DEFAULT true NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `couples_invite_code_idx` ON `couples` (`invite_code`);--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `session_user_id_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);--> statement-breakpoint
ALTER TABLE `activity_events` ADD `couple_id` text REFERENCES couples(id);--> statement-breakpoint
ALTER TABLE `activity_events` ADD `actor_user_id` text REFERENCES user(id);--> statement-breakpoint
CREATE INDEX `events_space_created_idx` ON `activity_events` (`couple_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `date_plans` ADD `couple_id` text REFERENCES couples(id);--> statement-breakpoint
ALTER TABLE `date_plans` ADD `creator_user_id` text REFERENCES user(id);--> statement-breakpoint
ALTER TABLE `date_plans` ADD `scheduled_at` text;--> statement-breakpoint
ALTER TABLE `date_plans` ADD `timezone` text DEFAULT 'Asia/Shanghai' NOT NULL;--> statement-breakpoint
ALTER TABLE `date_plans` ADD `status` text DEFAULT 'proposed' NOT NULL;--> statement-breakpoint
ALTER TABLE `date_plans` ADD `responded_by` text REFERENCES user(id);--> statement-breakpoint
ALTER TABLE `date_plans` ADD `responded_at` text;--> statement-breakpoint
ALTER TABLE `date_plans` ADD `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL;--> statement-breakpoint
CREATE INDEX `plans_space_created_idx` ON `date_plans` (`couple_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `plans_space_schedule_idx` ON `date_plans` (`couple_id`,`scheduled_at`);