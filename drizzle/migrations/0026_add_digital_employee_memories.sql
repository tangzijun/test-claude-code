CREATE TABLE `digital_employee_memories` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `run_id` varchar(36),
  `memory_type` varchar(50) NOT NULL,
  `summary` text NOT NULL,
  `rationale` text,
  `source_type` varchar(50) NOT NULL,
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `digital_employee_memories_id` PRIMARY KEY (`id`)
);

CREATE INDEX `idx_digital_employee_memories_employee_created`
  ON `digital_employee_memories` (`employee_id`, `created_at`);
CREATE INDEX `idx_digital_employee_memories_run_created`
  ON `digital_employee_memories` (`run_id`, `created_at`);

ALTER TABLE `digital_employee_memories` ADD CONSTRAINT `digital_employee_memories_employee_id_digital_employees_id_fk`
  FOREIGN KEY (`employee_id`) REFERENCES `digital_employees`(`id`) ON DELETE cascade ON UPDATE no action;
ALTER TABLE `digital_employee_memories` ADD CONSTRAINT `digital_employee_memories_run_id_digital_employee_runs_id_fk`
  FOREIGN KEY (`run_id`) REFERENCES `digital_employee_runs`(`id`) ON DELETE set null ON UPDATE no action;
ALTER TABLE `digital_employee_memories` ADD CONSTRAINT `digital_employee_memories_created_by_user_id_fk`
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;
