CREATE TABLE `agent_os_api_keys` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`key_prefix` varchar(32) NOT NULL,
	`key_hash` varchar(128) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`last_used_at` timestamp,
	`expires_at` timestamp,
	`revoked_at` timestamp,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_api_keys_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_os_api_keys_key_hash_unique` UNIQUE(`key_hash`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_admins` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`capabilities` json NOT NULL,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_admins_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_os_admins_agent_id_user_id_unique` UNIQUE(`agent_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_messages` (
	`id` varchar(64) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`conversation_id` varchar(36),
	`contact_id` varchar(36),
	`run_id` varchar(36),
	`role` varchar(30) NOT NULL,
	`message_type` varchar(40) NOT NULL,
	`title` varchar(200),
	`content` text NOT NULL,
	`badge` varchar(40),
	`emphasis` varchar(20),
	`details` json,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_contacts` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`notes` text,
	`metadata` json,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_contacts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_conversations` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`contact_id` varchar(36) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_memories` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`contact_id` varchar(36),
	`run_id` varchar(36),
	`scope` varchar(20) NOT NULL DEFAULT 'agent',
	`memory_type` varchar(50) NOT NULL,
	`summary` text NOT NULL,
	`rationale` text,
	`source_type` varchar(50) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`invalidated_at` timestamp,
	`invalidated_by` varchar(36),
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_memories_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_personas` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`identity` varchar(200) NOT NULL,
	`responsibilities` json NOT NULL,
	`focus_areas` json NOT NULL,
	`communication_style` json NOT NULL,
	`admin_rules` json NOT NULL,
	`memory_preferences` json NOT NULL,
	`is_current` boolean NOT NULL DEFAULT true,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_personas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_run_audits` (
	`id` varchar(36) NOT NULL,
	`run_id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`event_type` varchar(50) NOT NULL,
	`payload` json,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_run_audits_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_runs` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`contact_id` varchar(36),
	`task_id` varchar(36),
	`trigger_type` varchar(30) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'received',
	`truth_state` varchar(30) NOT NULL DEFAULT 'understood',
	`intent_type` varchar(50) NOT NULL,
	`draft_type` varchar(40),
	`input_summary` text,
	`result_summary` text,
	`result_payload` json,
	`error_code` varchar(100),
	`error_message` text,
	`triggered_by` varchar(36),
	`started_at` timestamp NOT NULL,
	`finished_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_service_bindings` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`integration_key` varchar(120) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'disabled',
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_service_bindings_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_os_service_bindings_agent_id_integration_key_unique` UNIQUE(`agent_id`,`integration_key`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_tasks` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'draft',
	`task_type` varchar(60) NOT NULL,
	`goal` text NOT NULL,
	`schedule_type` varchar(20) NOT NULL,
	`schedule_config` json,
	`target_audience` json NOT NULL,
	`delivery_channel` varchar(30) NOT NULL,
	`content_scope` json NOT NULL,
	`tool_requirements` json NOT NULL,
	`next_run_at` timestamp,
	`last_run_at` timestamp,
	`last_run_status` varchar(20),
	`created_by` varchar(36),
	`updated_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_tool_bindings` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`installation_id` varchar(36) NOT NULL,
	`tool_key` varchar(160) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'enabled',
	`execution_policy` varchar(30) NOT NULL,
	`trigger_policy` varchar(30) NOT NULL,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_tool_bindings_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_os_tool_bindings_agent_id_tool_key_unique` UNIQUE(`agent_id`,`tool_key`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_agents` (
	`id` varchar(36) NOT NULL,
	`org_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_agents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `agent_os_api_keys` ADD CONSTRAINT `agent_os_api_keys_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_api_keys` ADD CONSTRAINT `agent_os_api_keys_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_admins` ADD CONSTRAINT `agent_os_admins_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_admins` ADD CONSTRAINT `agent_os_admins_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_admins` ADD CONSTRAINT `agent_os_admins_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_messages` ADD CONSTRAINT `agent_os_messages_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_messages` ADD CONSTRAINT `agent_os_messages_conversation_id_agent_os_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `agent_os_conversations`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_messages` ADD CONSTRAINT `agent_os_messages_contact_id_agent_os_contacts_id_fk` FOREIGN KEY (`contact_id`) REFERENCES `agent_os_contacts`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_messages` ADD CONSTRAINT `agent_os_messages_run_id_agent_os_runs_id_fk` FOREIGN KEY (`run_id`) REFERENCES `agent_os_runs`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_messages` ADD CONSTRAINT `agent_os_messages_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_contacts` ADD CONSTRAINT `agent_os_contacts_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_contacts` ADD CONSTRAINT `agent_os_contacts_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_conversations` ADD CONSTRAINT `agent_os_conversations_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_conversations` ADD CONSTRAINT `agent_os_conversations_contact_id_agent_os_contacts_id_fk` FOREIGN KEY (`contact_id`) REFERENCES `agent_os_contacts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_conversations` ADD CONSTRAINT `agent_os_conversations_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_memories` ADD CONSTRAINT `agent_os_memories_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_memories` ADD CONSTRAINT `agent_os_memories_contact_id_agent_os_contacts_id_fk` FOREIGN KEY (`contact_id`) REFERENCES `agent_os_contacts`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_memories` ADD CONSTRAINT `agent_os_memories_run_id_agent_os_runs_id_fk` FOREIGN KEY (`run_id`) REFERENCES `agent_os_runs`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_memories` ADD CONSTRAINT `agent_os_memories_invalidated_by_user_id_fk` FOREIGN KEY (`invalidated_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_memories` ADD CONSTRAINT `agent_os_memories_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_personas` ADD CONSTRAINT `agent_os_personas_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_personas` ADD CONSTRAINT `agent_os_personas_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_run_audits` ADD CONSTRAINT `agent_os_run_audits_run_id_agent_os_runs_id_fk` FOREIGN KEY (`run_id`) REFERENCES `agent_os_runs`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_run_audits` ADD CONSTRAINT `agent_os_run_audits_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_run_audits` ADD CONSTRAINT `agent_os_run_audits_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_runs` ADD CONSTRAINT `agent_os_runs_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_runs` ADD CONSTRAINT `agent_os_runs_contact_id_agent_os_contacts_id_fk` FOREIGN KEY (`contact_id`) REFERENCES `agent_os_contacts`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_runs` ADD CONSTRAINT `agent_os_runs_task_id_agent_os_tasks_id_fk` FOREIGN KEY (`task_id`) REFERENCES `agent_os_tasks`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_runs` ADD CONSTRAINT `agent_os_runs_triggered_by_user_id_fk` FOREIGN KEY (`triggered_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_service_bindings` ADD CONSTRAINT `agent_os_service_bindings_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_service_bindings` ADD CONSTRAINT `agent_os_service_bindings_org_id_invite_codes_id_fk` FOREIGN KEY (`org_id`) REFERENCES `invite_codes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_service_bindings` ADD CONSTRAINT `agent_os_service_bindings_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_tasks` ADD CONSTRAINT `agent_os_tasks_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_tasks` ADD CONSTRAINT `agent_os_tasks_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_tasks` ADD CONSTRAINT `agent_os_tasks_updated_by_user_id_fk` FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `agent_os_tool_bindings_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `agent_os_tool_bindings_org_id_invite_codes_id_fk` FOREIGN KEY (`org_id`) REFERENCES `invite_codes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `agent_os_tool_bindings_installation_id_integration_installations_id_fk` FOREIGN KEY (`installation_id`) REFERENCES `integration_installations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `agent_os_tool_bindings_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_agents` ADD CONSTRAINT `agent_os_agents_org_id_invite_codes_id_fk` FOREIGN KEY (`org_id`) REFERENCES `invite_codes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_os_agents` ADD CONSTRAINT `agent_os_agents_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_agent_os_api_keys_agent_status` ON `agent_os_api_keys` (`agent_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_api_keys_prefix` ON `agent_os_api_keys` (`key_prefix`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_messages_agent_created` ON `agent_os_messages` (`agent_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_messages_conversation_created` ON `agent_os_messages` (`conversation_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_messages_contact_created` ON `agent_os_messages` (`contact_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_messages_run_created` ON `agent_os_messages` (`run_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_contacts_agent_status` ON `agent_os_contacts` (`agent_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_conversations_agent_contact` ON `agent_os_conversations` (`agent_id`,`contact_id`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_memories_agent_created` ON `agent_os_memories` (`agent_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_memories_contact_created` ON `agent_os_memories` (`contact_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_memories_run_created` ON `agent_os_memories` (`run_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_personas_agent_current` ON `agent_os_personas` (`agent_id`,`is_current`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_run_audits_run_created` ON `agent_os_run_audits` (`run_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_run_audits_agent_created` ON `agent_os_run_audits` (`agent_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_runs_agent_created` ON `agent_os_runs` (`agent_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_runs_contact_created` ON `agent_os_runs` (`contact_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_runs_task_created` ON `agent_os_runs` (`task_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_runs_status` ON `agent_os_runs` (`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_service_bindings_agent` ON `agent_os_service_bindings` (`agent_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_service_bindings_org` ON `agent_os_service_bindings` (`org_id`,`integration_key`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_tasks_agent_status` ON `agent_os_tasks` (`agent_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_tasks_next_run` ON `agent_os_tasks` (`status`,`next_run_at`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_tool_bindings_agent_status` ON `agent_os_tool_bindings` (`agent_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_tool_bindings_installation` ON `agent_os_tool_bindings` (`installation_id`);--> statement-breakpoint
CREATE INDEX `idx_agent_os_agents_org_status` ON `agent_os_agents` (`org_id`,`status`);
