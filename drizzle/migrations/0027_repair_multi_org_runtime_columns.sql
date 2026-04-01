-- Repair migration for databases that never received the original multi-org
-- ownership rollout before legacy columns were removed in code.
--
-- This migration is intentionally idempotent so it can be applied to:
-- 1. old databases that still have skills.team_id / conversations.skill_id
-- 2. partially-migrated databases where legacy columns are already gone

-- 1. Ensure skills.org_id exists and is backfilled.
SET @skills_org_id_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'skills'
    AND COLUMN_NAME = 'org_id'
);
SET @add_skills_org_id_sql := IF(
  @skills_org_id_exists = 0,
  'ALTER TABLE `skills` ADD COLUMN `org_id` varchar(36) DEFAULT NULL AFTER `user_id`',
  'SELECT 1'
);
PREPARE stmt FROM @add_skills_org_id_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @skills_org_fk_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'skills'
    AND COLUMN_NAME = 'org_id'
    AND REFERENCED_TABLE_NAME = 'orgs'
);
SET @add_skills_org_fk_sql := IF(
  @skills_org_fk_exists = 0,
  'ALTER TABLE `skills` ADD CONSTRAINT `skills_org_id_orgs_id_fk` FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade',
  'SELECT 1'
);
PREPARE stmt FROM @add_skills_org_fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE `skills` s
JOIN `org_members` om ON om.`user_id` = s.`user_id`
SET s.`org_id` = om.`org_id`
WHERE s.`org_id` IS NULL;

SET @skills_org_idx_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'skills'
    AND INDEX_NAME = 'idx_skills_org_id'
);
SET @add_skills_org_idx_sql := IF(
  @skills_org_idx_exists = 0,
  'CREATE INDEX `idx_skills_org_id` ON `skills` (`org_id`)',
  'SELECT 1'
);
PREPARE stmt FROM @add_skills_org_idx_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Ensure conversations.org_id and conversations.agent_id exist.
SET @conversations_org_id_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'conversations'
    AND COLUMN_NAME = 'org_id'
);
SET @add_conversations_org_id_sql := IF(
  @conversations_org_id_exists = 0,
  'ALTER TABLE `conversations` ADD COLUMN `org_id` varchar(36) DEFAULT NULL AFTER `user_id`',
  'SELECT 1'
);
PREPARE stmt FROM @add_conversations_org_id_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @conversations_agent_id_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'conversations'
    AND COLUMN_NAME = 'agent_id'
);
SET @add_conversations_agent_id_sql := IF(
  @conversations_agent_id_exists = 0,
  'ALTER TABLE `conversations` ADD COLUMN `agent_id` varchar(36) DEFAULT NULL AFTER `org_id`',
  'SELECT 1'
);
PREPARE stmt FROM @add_conversations_agent_id_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @conversations_org_fk_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'conversations'
    AND COLUMN_NAME = 'org_id'
    AND REFERENCED_TABLE_NAME = 'orgs'
);
SET @add_conversations_org_fk_sql := IF(
  @conversations_org_fk_exists = 0,
  'ALTER TABLE `conversations` ADD CONSTRAINT `conversations_org_id_orgs_id_fk` FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON DELETE cascade',
  'SELECT 1'
);
PREPARE stmt FROM @add_conversations_org_fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @conversations_agent_fk_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'conversations'
    AND COLUMN_NAME = 'agent_id'
    AND REFERENCED_TABLE_NAME = 'skills'
);
SET @add_conversations_agent_fk_sql := IF(
  @conversations_agent_fk_exists = 0,
  'ALTER TABLE `conversations` ADD CONSTRAINT `conversations_agent_id_skills_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `skills`(`id`) ON DELETE set null',
  'SELECT 1'
);
PREPARE stmt FROM @add_conversations_agent_fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @conversations_skill_id_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'conversations'
    AND COLUMN_NAME = 'skill_id'
);
SET @backfill_conversations_sql := IF(
  @conversations_skill_id_exists > 0,
  'UPDATE `conversations` c LEFT JOIN `skills` s ON s.`id` = c.`skill_id` SET c.`agent_id` = COALESCE(c.`agent_id`, c.`skill_id`), c.`org_id` = COALESCE(c.`org_id`, s.`org_id`) WHERE c.`agent_id` IS NULL OR c.`org_id` IS NULL',
  'UPDATE `conversations` c LEFT JOIN `skills` s ON s.`id` = c.`agent_id` SET c.`org_id` = COALESCE(c.`org_id`, s.`org_id`) WHERE c.`org_id` IS NULL'
);
PREPARE stmt FROM @backfill_conversations_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE `conversations` c
JOIN `org_members` om ON om.`user_id` = c.`user_id`
SET c.`org_id` = COALESCE(c.`org_id`, om.`org_id`)
WHERE c.`org_id` IS NULL;

SET @conversations_org_idx_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'conversations'
    AND INDEX_NAME = 'idx_conversations_org_id'
);
SET @add_conversations_org_idx_sql := IF(
  @conversations_org_idx_exists = 0,
  'CREATE INDEX `idx_conversations_org_id` ON `conversations` (`org_id`)',
  'SELECT 1'
);
PREPARE stmt FROM @add_conversations_org_idx_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @conversations_agent_idx_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'conversations'
    AND INDEX_NAME = 'idx_conversations_agent_id'
);
SET @add_conversations_agent_idx_sql := IF(
  @conversations_agent_idx_exists = 0,
  'CREATE INDEX `idx_conversations_agent_id` ON `conversations` (`agent_id`)',
  'SELECT 1'
);
PREPARE stmt FROM @add_conversations_agent_idx_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3. Ensure ai_usage_logs.agent_id exists to match runtime schema.
SET @usage_agent_id_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ai_usage_logs'
    AND COLUMN_NAME = 'agent_id'
);
SET @add_usage_agent_id_sql := IF(
  @usage_agent_id_exists = 0,
  'ALTER TABLE `ai_usage_logs` ADD COLUMN `agent_id` varchar(36) DEFAULT NULL AFTER `conversation_id`',
  'SELECT 1'
);
PREPARE stmt FROM @add_usage_agent_id_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @usage_agent_fk_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ai_usage_logs'
    AND COLUMN_NAME = 'agent_id'
    AND REFERENCED_TABLE_NAME = 'skills'
);
SET @add_usage_agent_fk_sql := IF(
  @usage_agent_fk_exists = 0,
  'ALTER TABLE `ai_usage_logs` ADD CONSTRAINT `ai_usage_logs_agent_id_skills_id_fk` FOREIGN KEY (`agent_id`) REFERENCES `skills`(`id`) ON DELETE set null',
  'SELECT 1'
);
PREPARE stmt FROM @add_usage_agent_fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE `ai_usage_logs` ul
LEFT JOIN `conversations` c ON c.`id` = ul.`conversation_id`
SET
  ul.`agent_id` = COALESCE(ul.`agent_id`, c.`agent_id`),
  ul.`org_id` = COALESCE(ul.`org_id`, c.`org_id`)
WHERE ul.`agent_id` IS NULL OR ul.`org_id` IS NULL;

UPDATE `ai_usage_logs` ul
JOIN `org_members` om ON om.`user_id` = ul.`user_id`
SET ul.`org_id` = COALESCE(ul.`org_id`, om.`org_id`)
WHERE ul.`org_id` IS NULL;
