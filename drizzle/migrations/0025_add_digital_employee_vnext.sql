CREATE TABLE `digital_employees` (
  `id` varchar(36) NOT NULL,
  `org_id` varchar(36) NOT NULL,
  `name` varchar(120) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'active',
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `digital_employees_id` PRIMARY KEY (`id`)
);

CREATE TABLE `digital_employee_personas` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `version` int NOT NULL DEFAULT 1,
  `identity` varchar(200) NOT NULL,
  `responsibilities` json NOT NULL,
  `focus_areas` json NOT NULL,
  `communication_style` json NOT NULL,
  `admin_rules` json NOT NULL,
  `memory_preferences` json NOT NULL,
  `is_current` boolean NOT NULL DEFAULT true,
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `digital_employee_personas_id` PRIMARY KEY (`id`)
);

CREATE TABLE `digital_employee_admins` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `user_id` varchar(36) NOT NULL,
  `capabilities` json NOT NULL,
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `digital_employee_admins_id` PRIMARY KEY (`id`),
  CONSTRAINT `digital_employee_admins_employee_user_unique` UNIQUE (`employee_id`, `user_id`)
);

CREATE TABLE `digital_employee_tasks` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'draft',
  `task_type` varchar(60) NOT NULL,
  `goal` text NOT NULL,
  `schedule_type` varchar(20) NOT NULL,
  `schedule_config` json,
  `target_audience` json NOT NULL,
  `delivery_channel` varchar(30) NOT NULL,
  `content_scope` json NOT NULL,
  `tool_requirements` json NOT NULL,
  `next_run_at` timestamp NULL,
  `last_run_at` timestamp NULL,
  `last_run_status` varchar(20),
  `created_by` varchar(36),
  `updated_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `digital_employee_tasks_id` PRIMARY KEY (`id`)
);

CREATE TABLE `digital_employee_runs` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `task_id` varchar(36),
  `trigger_type` varchar(30) NOT NULL,
  `status` varchar(30) NOT NULL DEFAULT 'received',
  `truth_state` varchar(30) NOT NULL DEFAULT '已理解',
  `intent_type` varchar(50) NOT NULL,
  `draft_type` varchar(40),
  `input_summary` text,
  `result_summary` text,
  `result_payload` json,
  `error_code` varchar(100),
  `error_message` text,
  `triggered_by` varchar(36),
  `started_at` timestamp NOT NULL,
  `finished_at` timestamp NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `digital_employee_runs_id` PRIMARY KEY (`id`)
);

CREATE TABLE `digital_employee_run_audits` (
  `id` varchar(36) NOT NULL,
  `run_id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `event_type` varchar(50) NOT NULL,
  `payload` json,
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `digital_employee_run_audits_id` PRIMARY KEY (`id`)
);

CREATE INDEX `idx_digital_employees_org_status` ON `digital_employees` (`org_id`, `status`);
CREATE INDEX `idx_digital_employee_personas_employee_current` ON `digital_employee_personas` (`employee_id`, `is_current`);
CREATE INDEX `idx_digital_employee_tasks_employee_status` ON `digital_employee_tasks` (`employee_id`, `status`);
CREATE INDEX `idx_digital_employee_tasks_next_run` ON `digital_employee_tasks` (`status`, `next_run_at`);
CREATE INDEX `idx_digital_employee_runs_employee_created` ON `digital_employee_runs` (`employee_id`, `created_at`);
CREATE INDEX `idx_digital_employee_runs_task_created` ON `digital_employee_runs` (`task_id`, `created_at`);
CREATE INDEX `idx_digital_employee_runs_status` ON `digital_employee_runs` (`status`);
CREATE INDEX `idx_digital_employee_run_audits_run_created` ON `digital_employee_run_audits` (`run_id`, `created_at`);
CREATE INDEX `idx_digital_employee_run_audits_employee_created` ON `digital_employee_run_audits` (`employee_id`, `created_at`);

ALTER TABLE `digital_employees` ADD CONSTRAINT `digital_employees_org_id_orgs_id_fk`
  FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade ON UPDATE no action;
ALTER TABLE `digital_employees` ADD CONSTRAINT `digital_employees_created_by_user_id_fk`
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;

ALTER TABLE `digital_employee_personas` ADD CONSTRAINT `digital_employee_personas_employee_id_digital_employees_id_fk`
  FOREIGN KEY (`employee_id`) REFERENCES `digital_employees`(`id`) ON DELETE cascade ON UPDATE no action;
ALTER TABLE `digital_employee_personas` ADD CONSTRAINT `digital_employee_personas_created_by_user_id_fk`
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;

ALTER TABLE `digital_employee_admins` ADD CONSTRAINT `digital_employee_admins_employee_id_digital_employees_id_fk`
  FOREIGN KEY (`employee_id`) REFERENCES `digital_employees`(`id`) ON DELETE cascade ON UPDATE no action;
ALTER TABLE `digital_employee_admins` ADD CONSTRAINT `digital_employee_admins_user_id_user_id_fk`
  FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;
ALTER TABLE `digital_employee_admins` ADD CONSTRAINT `digital_employee_admins_created_by_user_id_fk`
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;

ALTER TABLE `digital_employee_tasks` ADD CONSTRAINT `digital_employee_tasks_employee_id_digital_employees_id_fk`
  FOREIGN KEY (`employee_id`) REFERENCES `digital_employees`(`id`) ON DELETE cascade ON UPDATE no action;
ALTER TABLE `digital_employee_tasks` ADD CONSTRAINT `digital_employee_tasks_created_by_user_id_fk`
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;
ALTER TABLE `digital_employee_tasks` ADD CONSTRAINT `digital_employee_tasks_updated_by_user_id_fk`
  FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;

ALTER TABLE `digital_employee_runs` ADD CONSTRAINT `digital_employee_runs_employee_id_digital_employees_id_fk`
  FOREIGN KEY (`employee_id`) REFERENCES `digital_employees`(`id`) ON DELETE cascade ON UPDATE no action;
ALTER TABLE `digital_employee_runs` ADD CONSTRAINT `digital_employee_runs_task_id_digital_employee_tasks_id_fk`
  FOREIGN KEY (`task_id`) REFERENCES `digital_employee_tasks`(`id`) ON DELETE set null ON UPDATE no action;
ALTER TABLE `digital_employee_runs` ADD CONSTRAINT `digital_employee_runs_triggered_by_user_id_fk`
  FOREIGN KEY (`triggered_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;

ALTER TABLE `digital_employee_run_audits` ADD CONSTRAINT `digital_employee_run_audits_run_id_digital_employee_runs_id_fk`
  FOREIGN KEY (`run_id`) REFERENCES `digital_employee_runs`(`id`) ON DELETE cascade ON UPDATE no action;
ALTER TABLE `digital_employee_run_audits` ADD CONSTRAINT `digital_employee_run_audits_employee_id_digital_employees_id_fk`
  FOREIGN KEY (`employee_id`) REFERENCES `digital_employees`(`id`) ON DELETE cascade ON UPDATE no action;
ALTER TABLE `digital_employee_run_audits` ADD CONSTRAINT `digital_employee_run_audits_created_by_user_id_fk`
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;
