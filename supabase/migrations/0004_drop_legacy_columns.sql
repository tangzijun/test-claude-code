-- Run this AFTER all skills have been migrated to filesystem storage.
-- Verify migration is complete: SELECT count(*) FROM skills WHERE dir_path IS NULL;
-- Should return 0 before running this migration.

ALTER TABLE skills DROP COLUMN system_prompt;
ALTER TABLE skill_documents DROP COLUMN file_url;
ALTER TABLE skill_documents DROP COLUMN content;
ALTER TABLE skills ALTER COLUMN dir_path SET NOT NULL;
ALTER TABLE skill_documents ALTER COLUMN file_path SET NOT NULL;
