ALTER TABLE `chat_attachments` ADD `md5` varchar(32);
CREATE INDEX `chat_attachments_md5_idx` ON `chat_attachments` (`md5`);
