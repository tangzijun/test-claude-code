-- Remove the transitional conversation.skill_id column now that runtime code
-- reads and writes only agent_id.

SET @conversations_skill_fk := (
  SELECT CONSTRAINT_NAME
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'conversations'
    AND COLUMN_NAME = 'skill_id'
    AND REFERENCED_TABLE_NAME IS NOT NULL
  ORDER BY CONSTRAINT_NAME
  LIMIT 1
);
SET @drop_conversations_skill_fk_sql := IF(
  @conversations_skill_fk IS NOT NULL,
  CONCAT('ALTER TABLE `conversations` DROP FOREIGN KEY `', @conversations_skill_fk, '`'),
  'SELECT 1'
);
PREPARE stmt FROM @drop_conversations_skill_fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @conversations_skill_column_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'conversations'
    AND COLUMN_NAME = 'skill_id'
);
SET @drop_conversations_skill_column_sql := IF(
  @conversations_skill_column_exists > 0,
  'ALTER TABLE `conversations` DROP COLUMN `skill_id`',
  'SELECT 1'
);
PREPARE stmt FROM @drop_conversations_skill_column_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
