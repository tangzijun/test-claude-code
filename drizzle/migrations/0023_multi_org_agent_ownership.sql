-- Prepare schema for multi-org memberships and agent/org conversation attribution.
-- This migration is intentionally transitional: it adds new ownership columns and
-- backfills them while leaving legacy team/skill paths available for follow-up runtime refactors.

-- 1. Allow one user to join multiple orgs.
SET @org_members_user_unique := (
  SELECT INDEX_NAME
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'org_members'
    AND COLUMN_NAME = 'user_id'
    AND NON_UNIQUE = 0
    AND INDEX_NAME <> 'PRIMARY'
  ORDER BY INDEX_NAME
  LIMIT 1
);
SET @drop_org_members_user_unique_sql := IF(
  @org_members_user_unique IS NOT NULL,
  CONCAT('ALTER TABLE `org_members` DROP INDEX `', @org_members_user_unique, '`'),
  'SELECT 1'
);
PREPARE stmt FROM @drop_org_members_user_unique_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE `org_members`
  ADD CONSTRAINT `org_members_org_id_user_id_unique` UNIQUE(`org_id`, `user_id`);

-- 2. Add org ownership to skills so they can transition into enterprise agents.
ALTER TABLE `skills`
  ADD COLUMN `org_id` varchar(36) DEFAULT NULL AFTER `user_id`;
ALTER TABLE `skills`
  ADD CONSTRAINT `skills_org_id_orgs_id_fk`
  FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade;

UPDATE `skills` s
JOIN `org_members` om ON om.`user_id` = s.`user_id`
SET s.`org_id` = om.`org_id`
WHERE s.`org_id` IS NULL;

CREATE INDEX `idx_skills_org_id` ON `skills` (`org_id`);

-- 3. Add org/agent attribution to conversations.
ALTER TABLE `conversations`
  ADD COLUMN `org_id` varchar(36) DEFAULT NULL AFTER `user_id`;
ALTER TABLE `conversations`
  ADD COLUMN `agent_id` varchar(36) DEFAULT NULL AFTER `org_id`;
ALTER TABLE `conversations`
  ADD CONSTRAINT `conversations_org_id_orgs_id_fk`
  FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade;
ALTER TABLE `conversations`
  ADD CONSTRAINT `conversations_agent_id_skills_id_fk`
  FOREIGN KEY (`agent_id`) REFERENCES `skills`(`id`) ON DELETE set null;

UPDATE `conversations` c
LEFT JOIN `skills` s ON s.`id` = c.`skill_id`
SET
  c.`agent_id` = COALESCE(c.`agent_id`, c.`skill_id`),
  c.`org_id` = COALESCE(c.`org_id`, s.`org_id`)
WHERE c.`agent_id` IS NULL OR c.`org_id` IS NULL;

CREATE INDEX `idx_conversations_org_id` ON `conversations` (`org_id`);
CREATE INDEX `idx_conversations_agent_id` ON `conversations` (`agent_id`);

-- 4. Add agent attribution to usage logs.
ALTER TABLE `ai_usage_logs`
  ADD COLUMN `agent_id` varchar(36) DEFAULT NULL AFTER `conversation_id`;
ALTER TABLE `ai_usage_logs`
  ADD CONSTRAINT `ai_usage_logs_agent_id_skills_id_fk`
  FOREIGN KEY (`agent_id`) REFERENCES `skills`(`id`) ON DELETE set null;

UPDATE `ai_usage_logs` ul
LEFT JOIN `messages` m ON m.`id` = ul.`message_id`
LEFT JOIN `conversations` c ON c.`id` = COALESCE(ul.`conversation_id`, m.`conversation_id`)
SET
  ul.`conversation_id` = COALESCE(ul.`conversation_id`, m.`conversation_id`),
  ul.`agent_id` = COALESCE(ul.`agent_id`, c.`agent_id`),
  ul.`org_id` = COALESCE(ul.`org_id`, c.`org_id`)
WHERE ul.`agent_id` IS NULL OR ul.`org_id` IS NULL OR ul.`conversation_id` IS NULL;

CREATE INDEX `idx_agent` ON `ai_usage_logs` (`agent_id`);
