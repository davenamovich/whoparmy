ALTER TABLE `projects` ADD COLUMN `integrate_status` text DEFAULT 'none' NOT NULL;
--> statement-breakpoint
ALTER TABLE `projects` ADD COLUMN `integrate_mode` text;
--> statement-breakpoint
ALTER TABLE `projects` ADD COLUMN `integrate_summary` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `projects` ADD COLUMN `integrate_artifacts` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `projects` ADD COLUMN `integrate_requested_at` text;
--> statement-breakpoint
ALTER TABLE `projects` ADD COLUMN `integrate_completed_at` text;
--> statement-breakpoint
ALTER TABLE `x_ideas` ADD COLUMN `integrate_status` text DEFAULT 'none' NOT NULL;
--> statement-breakpoint
ALTER TABLE `x_ideas` ADD COLUMN `integrate_mode` text;
--> statement-breakpoint
ALTER TABLE `x_ideas` ADD COLUMN `integrate_summary` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `x_ideas` ADD COLUMN `integrate_artifacts` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `x_ideas` ADD COLUMN `integrate_requested_at` text;
--> statement-breakpoint
ALTER TABLE `x_ideas` ADD COLUMN `integrate_completed_at` text;
--> statement-breakpoint
CREATE TABLE `integrate_requests` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`project_id` integer NOT NULL,
	`mode` text DEFAULT 'auto' NOT NULL,
	`status` text DEFAULT 'QUEUED' NOT NULL,
	`requested_at` text NOT NULL,
	`completed_at` text,
	`task_id` text DEFAULT '' NOT NULL,
	`error` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `x_integrate_requests` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`x_idea_id` integer NOT NULL,
	`mode` text DEFAULT 'auto' NOT NULL,
	`status` text DEFAULT 'QUEUED' NOT NULL,
	`requested_at` text NOT NULL,
	`completed_at` text,
	`task_id` text DEFAULT '' NOT NULL,
	`error` text DEFAULT '' NOT NULL
);
