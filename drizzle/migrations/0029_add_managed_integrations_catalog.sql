CREATE TABLE `managed_integrations_catalog` (
  `id` varchar(36) NOT NULL,
  `integration_key` varchar(120) NOT NULL,
  `display_name` text NOT NULL,
  `description` text NOT NULL,
  `endpoint` text NOT NULL,
  `integration_mode` varchar(20) NOT NULL DEFAULT 'managed',
  `provider_kind` varchar(20) NOT NULL DEFAULT 'mcp',
  `install_experience` varchar(20) NOT NULL DEFAULT 'guided',
  `status` varchar(20) NOT NULL DEFAULT 'active',
  `categories` json NOT NULL,
  `tools_summary` json NOT NULL,
  `is_official` boolean NOT NULL DEFAULT false,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `pk_managed_integrations_catalog`
    PRIMARY KEY(`id`),
  CONSTRAINT `uq_managed_integrations_catalog_key`
    UNIQUE(`integration_key`)
);

--> statement-breakpoint

CREATE INDEX `idx_managed_integrations_catalog_status`
  ON `managed_integrations_catalog` (`status`);
