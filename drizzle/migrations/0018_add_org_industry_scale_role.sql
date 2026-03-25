-- Add industry and scale columns to orgs table
ALTER TABLE `orgs` ADD COLUMN `industry` varchar(100);
--> statement-breakpoint
ALTER TABLE `orgs` ADD COLUMN `scale` varchar(20);
--> statement-breakpoint
-- Add role column to org_members table
ALTER TABLE `org_members` ADD COLUMN `role` varchar(20) NOT NULL DEFAULT 'member';
