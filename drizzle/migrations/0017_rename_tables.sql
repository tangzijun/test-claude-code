-- ============================================================
-- 物理表重命名：统一三层业务概念
--   invite_codes        → orgs
--   user_invite_bindings → org_members
--   organizations       → teams
--   organization_members → team_members
-- 同时重命名相关列名
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ── Step 1: 重命名表 ──

RENAME TABLE
  `invite_codes`         TO `orgs`,
  `user_invite_bindings` TO `org_members`,
  `organizations`        TO `teams`,
  `organization_members` TO `team_members`;

-- ── Step 2: 重命名列 ──

-- org_members: invite_code_id → org_id
ALTER TABLE `org_members` CHANGE COLUMN `invite_code_id` `org_id` varchar(36) NOT NULL;

-- team_members: org_id → team_id
ALTER TABLE `team_members` CHANGE COLUMN `org_id` `team_id` varchar(36) NOT NULL;

-- skills: org_id → team_id
ALTER TABLE `skills` CHANGE COLUMN `org_id` `team_id` varchar(36) DEFAULT NULL;

-- mcp_servers: org_id → team_id
ALTER TABLE `mcp_servers` CHANGE COLUMN `org_id` `team_id` varchar(36) DEFAULT NULL;

-- admins: 先改 can_manage_orgs → can_manage_teams（避免与下一步冲突）
ALTER TABLE `admins` CHANGE COLUMN `can_manage_orgs` `can_manage_teams` boolean NOT NULL DEFAULT false;

-- admins: 再改 can_manage_invite_codes → can_manage_orgs
ALTER TABLE `admins` CHANGE COLUMN `can_manage_invite_codes` `can_manage_orgs` boolean NOT NULL DEFAULT false;

SET FOREIGN_KEY_CHECKS = 1;
