CREATE TABLE `agent_os_integrations` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`integration_key` varchar(120) NOT NULL,
	`provider_kind` varchar(40) NOT NULL DEFAULT 'mcp',
	`install_mode` varchar(40) NOT NULL DEFAULT 'managed_wrapper',
	`config` json,
	`credential_state` json,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`installation_state` varchar(30) NOT NULL DEFAULT 'not_started',
	`health_state` varchar(30) NOT NULL DEFAULT 'unknown',
	`last_error` text,
	`last_checked_at` timestamp,
	`auth_state_token` varchar(191),
	`auth_started_at` timestamp,
	`authorized_at` timestamp,
	`installed_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_integrations_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_os_integrations_agent_id_integration_key_unique` UNIQUE(`agent_id`,`integration_key`)
);
--> statement-breakpoint
CREATE TABLE `agent_os_integration_tools` (
	`id` varchar(36) NOT NULL,
	`integration_id` varchar(36) NOT NULL,
	`tool_key` varchar(160) NOT NULL,
	`tool_name` varchar(160) NOT NULL,
	`tool_kind` varchar(60) NOT NULL,
	`risk_level` varchar(30) NOT NULL DEFAULT 'unknown',
	`execution_mode` varchar(40) NOT NULL,
	`supports_immediate_execution` boolean NOT NULL DEFAULT false,
	`raw_descriptor` json,
	`synced_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_integration_tools_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_os_integration_tools_integration_id_tool_key_unique` UNIQUE(`integration_id`,`tool_key`)
);
--> statement-breakpoint
DROP TABLE `agent_os_tool_bindings`;
--> statement-breakpoint
DROP TABLE `agent_os_service_bindings`;
--> statement-breakpoint
CREATE TABLE `agent_os_tool_bindings` (
	`id` varchar(36) NOT NULL,
	`agent_id` varchar(36) NOT NULL,
	`integration_id` varchar(36) NOT NULL,
	`integration_tool_id` varchar(36) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'disabled',
	`execution_policy` varchar(30) NOT NULL,
	`trigger_policy` varchar(30) NOT NULL,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_os_tool_bindings_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_os_tool_bindings_agent_id_integration_tool_id_unique` UNIQUE(`agent_id`,`integration_tool_id`)
);
--> statement-breakpoint
ALTER TABLE `agent_os_integrations` ADD CONSTRAINT `agent_os_integrations_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `agent_os_integrations` ADD CONSTRAINT `agent_os_integrations_installed_by_user_id_fk` FOREIGN KEY (`installed_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `agent_os_integration_tools` ADD CONSTRAINT `aos_int_tools_integration_fk` FOREIGN KEY (`integration_id`) REFERENCES `agent_os_integrations`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `agent_os_tool_bindings_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `aos_tool_bindings_integration_fk` FOREIGN KEY (`integration_id`) REFERENCES `agent_os_integrations`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `aos_tool_bindings_tool_fk` FOREIGN KEY (`integration_tool_id`) REFERENCES `agent_os_integration_tools`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `agent_os_tool_bindings_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `idx_agent_os_integrations_agent_status` ON `agent_os_integrations` (`agent_id`,`status`);
--> statement-breakpoint
CREATE INDEX `idx_agent_os_integrations_installation` ON `agent_os_integrations` (`installation_state`,`health_state`);
--> statement-breakpoint
CREATE INDEX `idx_agent_os_integration_tools_integration` ON `agent_os_integration_tools` (`integration_id`,`tool_key`);
--> statement-breakpoint
CREATE INDEX `idx_agent_os_tool_bindings_agent_status` ON `agent_os_tool_bindings` (`agent_id`,`status`);
--> statement-breakpoint
CREATE INDEX `idx_agent_os_tool_bindings_integration` ON `agent_os_tool_bindings` (`integration_id`);
