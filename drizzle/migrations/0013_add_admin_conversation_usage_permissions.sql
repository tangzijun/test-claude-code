ALTER TABLE `admins` ADD COLUMN `can_view_conversation_stats` boolean NOT NULL DEFAULT false;
ALTER TABLE `admins` ADD COLUMN `can_view_user_usage` boolean NOT NULL DEFAULT false;
