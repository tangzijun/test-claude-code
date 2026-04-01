-- Add orgId to ai_usage_logs
ALTER TABLE `ai_usage_logs` ADD COLUMN `org_id` varchar(36);
CREATE INDEX `idx_org` ON `ai_usage_logs` (`org_id`);

-- Add canManagePlans to admins
ALTER TABLE `admins` ADD COLUMN `can_manage_plans` boolean NOT NULL DEFAULT false;

-- Create plans table
CREATE TABLE `plans` (
  `id` varchar(36) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text,
  `monthly_price` decimal(10,2) NOT NULL,
  `yearly_price` decimal(10,2) NOT NULL,
  `monthly_quota` decimal(10,2) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'active',
  `sort_order` int NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `plans_id` PRIMARY KEY(`id`)
);

-- Create org_subscriptions table
CREATE TABLE `org_subscriptions` (
  `id` varchar(36) NOT NULL,
  `org_id` varchar(36) NOT NULL,
  `plan_id` varchar(36) NOT NULL,
  `cycle` varchar(20) NOT NULL,
  `start_date` timestamp NOT NULL,
  `end_date` timestamp NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `org_subscriptions_id` PRIMARY KEY(`id`),
  CONSTRAINT `org_subscriptions_org_id_invite_codes_id_fk` FOREIGN KEY (`org_id`) REFERENCES `invite_codes`(`id`) ON DELETE cascade,
  CONSTRAINT `org_subscriptions_plan_id_plans_id_fk` FOREIGN KEY (`plan_id`) REFERENCES `plans`(`id`)
);

-- Create org_balance table
CREATE TABLE `org_balance` (
  `id` varchar(36) NOT NULL,
  `org_id` varchar(36) NOT NULL,
  `balance` decimal(16,8) NOT NULL DEFAULT '0',
  `quota_balance` decimal(16,8) NOT NULL DEFAULT '0',
  `quota_reset_at` timestamp,
  `updated_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `org_balance_id` PRIMARY KEY(`id`),
  CONSTRAINT `org_balance_org_id_unique` UNIQUE(`org_id`),
  CONSTRAINT `org_balance_org_id_invite_codes_id_fk` FOREIGN KEY (`org_id`) REFERENCES `invite_codes`(`id`) ON DELETE cascade
);

-- Create org_transactions table
CREATE TABLE `org_transactions` (
  `id` varchar(36) NOT NULL,
  `org_id` varchar(36) NOT NULL,
  `type` varchar(20) NOT NULL,
  `amount` decimal(16,8) NOT NULL,
  `balance_before` decimal(16,8) NOT NULL,
  `balance_after` decimal(16,8) NOT NULL,
  `description` varchar(500),
  `payment_method` varchar(20),
  `payment_trade_no` varchar(200),
  `operator_user_id` varchar(36),
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `org_transactions_id` PRIMARY KEY(`id`),
  CONSTRAINT `org_transactions_org_id_invite_codes_id_fk` FOREIGN KEY (`org_id`) REFERENCES `invite_codes`(`id`) ON DELETE cascade
);

CREATE INDEX `idx_org_created` ON `org_transactions` (`org_id`, `created_at`);
