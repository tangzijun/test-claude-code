CREATE TABLE `integration_installations` (
  `id` varchar(36) NOT NULL,
  `org_id` varchar(36) NOT NULL,
  `integration_key` varchar(120) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'active',
  `auth_mode` varchar(40) NOT NULL,
  `config` json NOT NULL,
  `capability_scope` json NOT NULL,
  `health_state` varchar(30) NOT NULL DEFAULT 'ok',
  `last_error` text,
  `installed_by` varchar(36),
  `installed_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `pk_integration_installations`
    PRIMARY KEY(`id`),
  CONSTRAINT `fk_int_install_org`
    FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade,
  CONSTRAINT `fk_int_install_installed_by`
    FOREIGN KEY (`installed_by`) REFERENCES `user`(`id`) ON DELETE set null,
  CONSTRAINT `uq_int_install_org_key`
    UNIQUE(`org_id`, `integration_key`)
);

CREATE INDEX `idx_integration_installations_org_status`
  ON `integration_installations` (`org_id`, `status`);

CREATE TABLE `digital_employee_tool_bindings` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `org_id` varchar(36) NOT NULL,
  `installation_id` varchar(36) NOT NULL,
  `tool_key` varchar(160) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'enabled',
  `execution_policy` varchar(30) NOT NULL,
  `trigger_policy` varchar(30) NOT NULL,
  `created_by` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `pk_digital_employee_tool_bindings`
    PRIMARY KEY(`id`),
  CONSTRAINT `fk_detb_employee`
    FOREIGN KEY (`employee_id`) REFERENCES `digital_employees`(`id`) ON DELETE cascade,
  CONSTRAINT `fk_detb_org`
    FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade,
  CONSTRAINT `fk_detb_installation`
    FOREIGN KEY (`installation_id`) REFERENCES `integration_installations`(`id`) ON DELETE cascade,
  CONSTRAINT `fk_detb_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON DELETE set null,
  CONSTRAINT `uq_detb_employee_tool`
    UNIQUE(`employee_id`, `tool_key`)
);

CREATE INDEX `idx_digital_employee_tool_bindings_employee_status`
  ON `digital_employee_tool_bindings` (`employee_id`, `status`);

CREATE INDEX `idx_digital_employee_tool_bindings_installation`
  ON `digital_employee_tool_bindings` (`installation_id`);
