SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_admins'
	  AND constraint_name = 'agent_os_admins_employee_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists > 0,
	'ALTER TABLE `agent_os_admins` DROP FOREIGN KEY `agent_os_admins_employee_id_agent_os_agents_id_fk`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @old_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_admins'
	  AND column_name = 'employee_id'
);
--> statement-breakpoint
SET @new_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_admins'
	  AND column_name = 'agent_id'
);
--> statement-breakpoint
SET @sql := IF(
	@old_column_exists > 0 AND @new_column_exists = 0,
	'ALTER TABLE `agent_os_admins` RENAME COLUMN `employee_id` TO `agent_id`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_admins'
	  AND constraint_name = 'agent_os_admins_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_admins` ADD CONSTRAINT `agent_os_admins_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_contacts'
	  AND constraint_name = 'agent_os_contacts_employee_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists > 0,
	'ALTER TABLE `agent_os_contacts` DROP FOREIGN KEY `agent_os_contacts_employee_id_agent_os_agents_id_fk`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @old_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_contacts'
	  AND column_name = 'employee_id'
);
--> statement-breakpoint
SET @new_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_contacts'
	  AND column_name = 'agent_id'
);
--> statement-breakpoint
SET @sql := IF(
	@old_column_exists > 0 AND @new_column_exists = 0,
	'ALTER TABLE `agent_os_contacts` RENAME COLUMN `employee_id` TO `agent_id`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_contacts'
	  AND constraint_name = 'agent_os_contacts_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_contacts` ADD CONSTRAINT `agent_os_contacts_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_conversations'
	  AND constraint_name = 'agent_os_conversations_employee_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists > 0,
	'ALTER TABLE `agent_os_conversations` DROP FOREIGN KEY `agent_os_conversations_employee_id_agent_os_agents_id_fk`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @old_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_conversations'
	  AND column_name = 'employee_id'
);
--> statement-breakpoint
SET @new_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_conversations'
	  AND column_name = 'agent_id'
);
--> statement-breakpoint
SET @sql := IF(
	@old_column_exists > 0 AND @new_column_exists = 0,
	'ALTER TABLE `agent_os_conversations` RENAME COLUMN `employee_id` TO `agent_id`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_conversations'
	  AND constraint_name = 'agent_os_conversations_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_conversations` ADD CONSTRAINT `agent_os_conversations_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_personas'
	  AND constraint_name = 'agent_os_personas_employee_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists > 0,
	'ALTER TABLE `agent_os_personas` DROP FOREIGN KEY `agent_os_personas_employee_id_agent_os_agents_id_fk`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @old_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_personas'
	  AND column_name = 'employee_id'
);
--> statement-breakpoint
SET @new_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_personas'
	  AND column_name = 'agent_id'
);
--> statement-breakpoint
SET @sql := IF(
	@old_column_exists > 0 AND @new_column_exists = 0,
	'ALTER TABLE `agent_os_personas` RENAME COLUMN `employee_id` TO `agent_id`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_personas'
	  AND constraint_name = 'agent_os_personas_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_personas` ADD CONSTRAINT `agent_os_personas_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @old_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_tasks'
	  AND column_name = 'employee_id'
);
--> statement-breakpoint
SET @new_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_tasks'
	  AND column_name = 'agent_id'
);
--> statement-breakpoint
SET @sql := IF(
	@old_column_exists > 0 AND @new_column_exists = 0,
	'ALTER TABLE `agent_os_tasks` RENAME COLUMN `employee_id` TO `agent_id`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_tasks'
	  AND constraint_name = 'agent_os_tasks_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_tasks` ADD CONSTRAINT `agent_os_tasks_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_runs'
	  AND constraint_name = 'agent_os_runs_employee_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists > 0,
	'ALTER TABLE `agent_os_runs` DROP FOREIGN KEY `agent_os_runs_employee_id_agent_os_agents_id_fk`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @old_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_runs'
	  AND column_name = 'employee_id'
);
--> statement-breakpoint
SET @new_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_runs'
	  AND column_name = 'agent_id'
);
--> statement-breakpoint
SET @sql := IF(
	@old_column_exists > 0 AND @new_column_exists = 0,
	'ALTER TABLE `agent_os_runs` RENAME COLUMN `employee_id` TO `agent_id`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_runs'
	  AND constraint_name = 'agent_os_runs_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_runs` ADD CONSTRAINT `agent_os_runs_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
UPDATE `agent_os_runs`
SET `truth_state` = 'understood'
WHERE `truth_state` = '已理解';
--> statement-breakpoint
ALTER TABLE `agent_os_runs`
MODIFY COLUMN `truth_state` varchar(30) NOT NULL DEFAULT 'understood';
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_run_audits'
	  AND constraint_name = 'agent_os_run_audits_employee_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists > 0,
	'ALTER TABLE `agent_os_run_audits` DROP FOREIGN KEY `agent_os_run_audits_employee_id_agent_os_agents_id_fk`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @old_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_run_audits'
	  AND column_name = 'employee_id'
);
--> statement-breakpoint
SET @new_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_run_audits'
	  AND column_name = 'agent_id'
);
--> statement-breakpoint
SET @sql := IF(
	@old_column_exists > 0 AND @new_column_exists = 0,
	'ALTER TABLE `agent_os_run_audits` RENAME COLUMN `employee_id` TO `agent_id`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_run_audits'
	  AND constraint_name = 'agent_os_run_audits_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_run_audits` ADD CONSTRAINT `agent_os_run_audits_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_memories'
	  AND constraint_name = 'agent_os_memories_employee_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists > 0,
	'ALTER TABLE `agent_os_memories` DROP FOREIGN KEY `agent_os_memories_employee_id_agent_os_agents_id_fk`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @old_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_memories'
	  AND column_name = 'employee_id'
);
--> statement-breakpoint
SET @new_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_memories'
	  AND column_name = 'agent_id'
);
--> statement-breakpoint
SET @sql := IF(
	@old_column_exists > 0 AND @new_column_exists = 0,
	'ALTER TABLE `agent_os_memories` RENAME COLUMN `employee_id` TO `agent_id`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_memories'
	  AND constraint_name = 'agent_os_memories_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_memories` ADD CONSTRAINT `agent_os_memories_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_messages'
	  AND constraint_name = 'agent_os_messages_employee_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists > 0,
	'ALTER TABLE `agent_os_messages` DROP FOREIGN KEY `agent_os_messages_employee_id_agent_os_agents_id_fk`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @old_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_messages'
	  AND column_name = 'employee_id'
);
--> statement-breakpoint
SET @new_column_exists := (
	SELECT COUNT(*)
	FROM information_schema.columns
	WHERE table_schema = DATABASE()
	  AND table_name = 'agent_os_messages'
	  AND column_name = 'agent_id'
);
--> statement-breakpoint
SET @sql := IF(
	@old_column_exists > 0 AND @new_column_exists = 0,
	'ALTER TABLE `agent_os_messages` RENAME COLUMN `employee_id` TO `agent_id`',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_messages'
	  AND constraint_name = 'agent_os_messages_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_messages` ADD CONSTRAINT `agent_os_messages_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_integration_tools'
	  AND constraint_name = 'aos_int_tools_integration_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_integration_tools` ADD CONSTRAINT `aos_int_tools_integration_fk` FOREIGN KEY (`integration_id`) REFERENCES `agent_os_integrations`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_tool_bindings'
	  AND constraint_name = 'agent_os_tool_bindings_agent_id_agent_os_agents_id_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `agent_os_tool_bindings_agent_id_agent_os_agents_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `agent_os_agents`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_tool_bindings'
	  AND constraint_name = 'aos_tool_bindings_integration_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `aos_tool_bindings_integration_fk` FOREIGN KEY (`integration_id`) REFERENCES `agent_os_integrations`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
--> statement-breakpoint
SET @fk_exists := (
	SELECT COUNT(*)
	FROM information_schema.referential_constraints
	WHERE constraint_schema = DATABASE()
	  AND table_name = 'agent_os_tool_bindings'
	  AND constraint_name = 'aos_tool_bindings_tool_fk'
);
--> statement-breakpoint
SET @sql := IF(
	@fk_exists = 0,
	'ALTER TABLE `agent_os_tool_bindings` ADD CONSTRAINT `aos_tool_bindings_tool_fk` FOREIGN KEY (`integration_tool_id`) REFERENCES `agent_os_integration_tools`(`id`) ON DELETE cascade ON UPDATE no action',
	'SELECT 1'
);
--> statement-breakpoint
PREPARE stmt FROM @sql;
--> statement-breakpoint
EXECUTE stmt;
--> statement-breakpoint
DEALLOCATE PREPARE stmt;
