CREATE TABLE `digital_employee_chat_messages` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `run_id` varchar(36),
  `role` varchar(30) NOT NULL,
  `message_type` varchar(40) NOT NULL,
  `title` varchar(200),
  `content` text NOT NULL,
  `badge` varchar(40),
  `emphasis` varchar(20),
  `details` json,
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `digital_employee_chat_messages_id` PRIMARY KEY(`id`),
  CONSTRAINT `de_chat_messages_employee_fk` FOREIGN KEY (`employee_id`) REFERENCES `digital_employees`(`id`) ON DELETE cascade,
  CONSTRAINT `de_chat_messages_run_fk` FOREIGN KEY (`run_id`) REFERENCES `digital_employee_runs`(`id`) ON DELETE set null,
  CONSTRAINT `de_chat_messages_created_by_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_digital_employee_chat_messages_employee_created` ON `digital_employee_chat_messages` (`employee_id`,`created_at`);
--> statement-breakpoint
CREATE INDEX `idx_digital_employee_chat_messages_run_created` ON `digital_employee_chat_messages` (`run_id`,`created_at`);
