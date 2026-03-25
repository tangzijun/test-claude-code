CREATE TABLE `shared_conversations` (
	`id` varchar(36) NOT NULL,
	`conversation_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`selected_message_ids` json NOT NULL,
	`share_token` varchar(64) NOT NULL,
	`title` text,
	`skill_name` text,
	`model` varchar(255),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `shared_conversations_id` PRIMARY KEY(`id`),
	CONSTRAINT `shared_conversations_share_token_unique` UNIQUE(`share_token`)
);
--> statement-breakpoint

ALTER TABLE `shared_conversations` ADD CONSTRAINT `shared_conversations_conversation_id_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `shared_conversations` ADD CONSTRAINT `shared_conversations_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE cascade ON UPDATE no action;
