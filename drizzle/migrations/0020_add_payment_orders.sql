CREATE TABLE `payment_orders` (
  `id` varchar(36) NOT NULL,
  `org_id` varchar(36) NOT NULL,
  `type` varchar(20) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'pending',
  `payment_method` varchar(20) NOT NULL,
  `trade_no` varchar(200),
  `metadata` json,
  `paid_at` timestamp,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `payment_orders_id` PRIMARY KEY(`id`),
  CONSTRAINT `payment_orders_org_id_orgs_id_fk` FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_payment_orders_org_created` ON `payment_orders` (`org_id`, `created_at`);
--> statement-breakpoint
CREATE INDEX `idx_payment_orders_status` ON `payment_orders` (`status`);
