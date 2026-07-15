CREATE TABLE `activity_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`couple_code` text NOT NULL,
	`actor` text NOT NULL,
	`actor_name` text NOT NULL,
	`action` text NOT NULL,
	`detail` text NOT NULL,
	`icon` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `date_plans` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`couple_code` text NOT NULL,
	`actor` text NOT NULL,
	`actor_name` text NOT NULL,
	`date_label` text NOT NULL,
	`time_slot` text NOT NULL,
	`location` text NOT NULL,
	`food` text NOT NULL,
	`food_icon` text NOT NULL,
	`activity_timing` text NOT NULL,
	`activity` text NOT NULL,
	`activity_icon` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
