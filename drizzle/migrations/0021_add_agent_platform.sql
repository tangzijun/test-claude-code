CREATE TABLE `agents` (
  `id` varchar(36) NOT NULL,
  `org_id` varchar(36) NOT NULL,
  `name` varchar(120) NOT NULL,
  `template_type` varchar(50) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'active',
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `agents_id` PRIMARY KEY(`id`),
  CONSTRAINT `agents_org_id_orgs_id_fk` FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade,
  CONSTRAINT `agents_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_agents_org_status` ON `agents` (`org_id`, `status`);
--> statement-breakpoint
CREATE INDEX `idx_agents_template` ON `agents` (`template_type`);
--> statement-breakpoint
CREATE TABLE `agent_configs` (
  `id` varchar(36) NOT NULL,
  `agent_id` varchar(36) NOT NULL,
  `config` json NOT NULL,
  `version` int NOT NULL DEFAULT 1,
  `updated_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `agent_configs_id` PRIMARY KEY(`id`),
  CONSTRAINT `agent_configs_agent_id_unique` UNIQUE(`agent_id`),
  CONSTRAINT `agent_configs_agent_id_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agents`(`id`) ON DELETE cascade,
  CONSTRAINT `agent_configs_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `agent_permissions` (
  `id` varchar(36) NOT NULL,
  `agent_id` varchar(36) NOT NULL,
  `subject_type` varchar(20) NOT NULL,
  `subject_id` varchar(36) NOT NULL,
  `permission` varchar(20) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `agent_permissions_id` PRIMARY KEY(`id`),
  CONSTRAINT `agent_permissions_agent_id_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agents`(`id`) ON DELETE cascade,
  CONSTRAINT `agent_permissions_unique` UNIQUE(`agent_id`, `subject_type`, `subject_id`, `permission`)
);
--> statement-breakpoint
CREATE TABLE `agent_runs` (
  `id` varchar(36) NOT NULL,
  `agent_id` varchar(36) NOT NULL,
  `trigger_type` varchar(20) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'pending',
  `input` json,
  `result_summary` text,
  `error_message` text,
  `started_at` timestamp,
  `finished_at` timestamp,
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `agent_runs_id` PRIMARY KEY(`id`),
  CONSTRAINT `agent_runs_agent_id_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agents`(`id`) ON DELETE cascade,
  CONSTRAINT `agent_runs_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_agent_runs_agent_created` ON `agent_runs` (`agent_id`, `created_at`);
--> statement-breakpoint
CREATE INDEX `idx_agent_runs_status` ON `agent_runs` (`status`);
--> statement-breakpoint
CREATE TABLE `agent_reports` (
  `id` varchar(36) NOT NULL,
  `agent_id` varchar(36) NOT NULL,
  `run_id` varchar(36) NOT NULL,
  `report_type` varchar(20) NOT NULL,
  `target_scope` json,
  `content` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `agent_reports_id` PRIMARY KEY(`id`),
  CONSTRAINT `agent_reports_agent_id_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agents`(`id`) ON DELETE cascade,
  CONSTRAINT `agent_reports_run_id_agent_runs_id_fk` FOREIGN KEY (`run_id`) REFERENCES `agent_runs`(`id`) ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_agent_reports_run_type` ON `agent_reports` (`run_id`, `report_type`);
--> statement-breakpoint
CREATE TABLE `agent_conversations` (
  `id` varchar(36) NOT NULL,
  `agent_id` varchar(36) NOT NULL,
  `user_id` varchar(36) NOT NULL,
  `title` varchar(200),
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `agent_conversations_id` PRIMARY KEY(`id`),
  CONSTRAINT `agent_conversations_agent_id_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agents`(`id`) ON DELETE cascade,
  CONSTRAINT `agent_conversations_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_agent_conversations_agent_user` ON `agent_conversations` (`agent_id`, `user_id`);
--> statement-breakpoint
CREATE TABLE `agent_messages` (
  `id` varchar(36) NOT NULL,
  `conversation_id` varchar(36) NOT NULL,
  `role` varchar(20) NOT NULL,
  `content` text NOT NULL,
  `message_type` varchar(30) NOT NULL DEFAULT 'chat',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `agent_messages_id` PRIMARY KEY(`id`),
  CONSTRAINT `agent_messages_conversation_id_agent_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `agent_conversations`(`id`) ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_agent_messages_conversation_created` ON `agent_messages` (`conversation_id`, `created_at`);
