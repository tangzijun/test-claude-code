ALTER TABLE `skill_documents`
  ADD COLUMN `text_url` text,
  ADD COLUMN `media_type` varchar(255),
  DROP COLUMN `file_path`,
  DROP COLUMN `content`;

ALTER TABLE `chat_attachments`
  ADD COLUMN `text_url` text,
  MODIFY COLUMN `conversation_id` varchar(36) NULL,
  DROP COLUMN `extracted_text`;
