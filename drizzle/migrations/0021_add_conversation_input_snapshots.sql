CREATE TABLE `conversation_input_snapshots` (
  `id` varchar(36) NOT NULL,
  `conversation_id` varchar(36) NOT NULL,
  `user_message_id` varchar(36),
  `model` varchar(255),
  `system_prompt` text NOT NULL,
  `input_messages` json NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `conversation_input_snapshots_id` PRIMARY KEY(`id`),
  CONSTRAINT `conversation_input_snapshots_conversation_id_conversations_id_fk`
    FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE cascade,
  CONSTRAINT `conversation_input_snapshots_user_message_id_messages_id_fk`
    FOREIGN KEY (`user_message_id`) REFERENCES `messages`(`id`) ON DELETE set null
);

CREATE INDEX `idx_snapshot_conversation`
  ON `conversation_input_snapshots` (`conversation_id`);

CREATE INDEX `idx_snapshot_user_message`
  ON `conversation_input_snapshots` (`user_message_id`);
