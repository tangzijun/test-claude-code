ALTER TABLE `user` ADD `banned` boolean NOT NULL DEFAULT false;
ALTER TABLE `user` ADD `banned_at` timestamp NULL;
ALTER TABLE `admins` ADD `can_manage_users` boolean NOT NULL DEFAULT false;
