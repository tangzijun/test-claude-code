CREATE TABLE `chat_attachments` (
  `id` varchar(36) NOT NULL,
  `conversation_id` varchar(36) NOT NULL,
  `message_id` varchar(36),
  `file_name` text NOT NULL,
  `media_type` varchar(255) NOT NULL,
  `oss_url` text NOT NULL,
  `extracted_text` text,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `chat_attachments_id` PRIMARY KEY(`id`),
  CONSTRAINT `chat_attachments_conversation_id_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE cascade ON UPDATE no action,
  CONSTRAINT `chat_attachments_message_id_messages_id_fk` FOREIGN KEY (`message_id`) REFERENCES `messages`(`id`) ON DELETE set null ON UPDATE no action
);

ALTER TABLE `messages` DROP COLUMN `attachments`;
