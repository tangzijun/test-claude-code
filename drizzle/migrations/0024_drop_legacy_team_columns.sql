-- Drop legacy team-scoped schema that no longer has runtime callers.

DROP TABLE IF EXISTS `conversation_skills`;

SET @skills_team_fk := (
  SELECT CONSTRAINT_NAME
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'skills'
    AND COLUMN_NAME = 'team_id'
    AND REFERENCED_TABLE_NAME IS NOT NULL
  ORDER BY CONSTRAINT_NAME
  LIMIT 1
);
SET @drop_skills_team_fk_sql := IF(
  @skills_team_fk IS NOT NULL,
  CONCAT('ALTER TABLE `skills` DROP FOREIGN KEY `', @skills_team_fk, '`'),
  'SELECT 1'
);
PREPARE stmt FROM @drop_skills_team_fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @skills_team_column_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'skills'
    AND COLUMN_NAME = 'team_id'
);
SET @drop_skills_team_column_sql := IF(
  @skills_team_column_exists > 0,
  'ALTER TABLE `skills` DROP COLUMN `team_id`',
  'SELECT 1'
);
PREPARE stmt FROM @drop_skills_team_column_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @mcp_team_fk := (
  SELECT CONSTRAINT_NAME
  FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'mcp_servers'
    AND COLUMN_NAME = 'team_id'
    AND REFERENCED_TABLE_NAME IS NOT NULL
  ORDER BY CONSTRAINT_NAME
  LIMIT 1
);
SET @drop_mcp_team_fk_sql := IF(
  @mcp_team_fk IS NOT NULL,
  CONCAT('ALTER TABLE `mcp_servers` DROP FOREIGN KEY `', @mcp_team_fk, '`'),
  'SELECT 1'
);
PREPARE stmt FROM @drop_mcp_team_fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @mcp_team_column_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'mcp_servers'
    AND COLUMN_NAME = 'team_id'
);
SET @drop_mcp_team_column_sql := IF(
  @mcp_team_column_exists > 0,
  'ALTER TABLE `mcp_servers` DROP COLUMN `team_id`',
  'SELECT 1'
);
PREPARE stmt FROM @drop_mcp_team_column_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @admins_can_manage_teams_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'admins'
    AND COLUMN_NAME = 'can_manage_teams'
);
SET @drop_admins_can_manage_teams_sql := IF(
  @admins_can_manage_teams_exists > 0,
  'ALTER TABLE `admins` DROP COLUMN `can_manage_teams`',
  'SELECT 1'
);
PREPARE stmt FROM @drop_admins_can_manage_teams_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
