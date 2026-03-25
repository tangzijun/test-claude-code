CREATE TABLE `digital_employee_service_bindings` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `org_id` varchar(36) NOT NULL,
  `integration_key` varchar(120) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'disabled',
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `digital_employee_service_bindings_id` PRIMARY KEY(`id`),
  CONSTRAINT `desb_employee_fk` FOREIGN KEY (`employee_id`) REFERENCES `digital_employees`(`id`) ON DELETE cascade,
  CONSTRAINT `desb_org_fk` FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade,
  CONSTRAINT `desb_created_by_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null,
  CONSTRAINT `desb_employee_integration_unique` UNIQUE(`employee_id`, `integration_key`)
);
--> statement-breakpoint
CREATE INDEX `idx_desb_employee` ON `digital_employee_service_bindings` (`employee_id`, `status`);
--> statement-breakpoint
CREATE INDEX `idx_desb_org` ON `digital_employee_service_bindings` (`org_id`, `integration_key`);
