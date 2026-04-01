-- Drop legacy invite/team tables after invite flows have migrated to org tables.

DROP TABLE IF EXISTS `team_agent_contact_mappings`;
DROP TABLE IF EXISTS `team_agent_bindings`;
DROP TABLE IF EXISTS `team_members`;
DROP TABLE IF EXISTS `teams`;
