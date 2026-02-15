ALTER TABLE skills ADD COLUMN dir_path TEXT;
ALTER TABLE skills ALTER COLUMN system_prompt DROP NOT NULL;
ALTER TABLE skill_documents ADD COLUMN file_path TEXT;
ALTER TABLE skill_documents ALTER COLUMN file_url DROP NOT NULL;
