/**
 * Migration script: Migrate existing skills from DB-only storage to filesystem.
 *
 * Usage: bun run scripts/migrate-skills-to-filesystem.ts
 *
 * This script:
 * 1. Reads all skills from the database
 * 2. Creates filesystem directories for each skill
 * 3. Writes SKILL.md files from DB systemPrompt
 * 4. Migrates documents to local filesystem (downloads from Supabase Storage)
 * 5. Updates DB records with dirPath and filePath
 */
import { db } from "../src/lib/db";
import { skills, skillDocuments } from "../src/lib/db/schema";
import { eq, isNull } from "drizzle-orm";
import {
  createSkillDirectory,
  writeSkillMd,
  saveDocument,
} from "../src/lib/skills/filesystem";
import { getSkillDir } from "../src/lib/skills/config";

async function main() {
  console.log("Starting skills filesystem migration...\n");

  // Find skills without dirPath (not yet migrated)
  const unmigrated = await db
    .select()
    .from(skills)
    .where(isNull(skills.dirPath));

  console.log(`Found ${unmigrated.length} skills to migrate.\n`);

  let migrated = 0;
  let failed = 0;

  for (const skill of unmigrated) {
    try {
      console.log(`Migrating skill: ${skill.name} (${skill.id})`);

      // Create directory and write SKILL.md
      await createSkillDirectory(skill.userId, skill.id);
      await writeSkillMd(
        skill.userId,
        skill.id,
        {
          name: skill.name,
          description: skill.description ?? undefined,
          model: skill.model,
          temperature: skill.temperature,
        },
        skill.systemPrompt || ""
      );

      // Update dirPath in DB
      const dirPath = getSkillDir(skill.userId, skill.id);
      await db
        .update(skills)
        .set({ dirPath })
        .where(eq(skills.id, skill.id));

      // Migrate documents
      const docs = await db
        .select()
        .from(skillDocuments)
        .where(eq(skillDocuments.skillId, skill.id));

      for (const doc of docs) {
        try {
          // If document has content in DB, write it to filesystem
          if (doc.content) {
            const buffer = Buffer.from(doc.content, "utf-8");
            const filePath = await saveDocument(
              skill.userId,
              skill.id,
              doc.fileName,
              buffer
            );
            await db
              .update(skillDocuments)
              .set({ filePath })
              .where(eq(skillDocuments.id, doc.id));
            console.log(`  - Migrated document: ${doc.fileName}`);
          } else if (doc.fileUrl) {
            // Try to download from Supabase Storage
            try {
              const response = await fetch(doc.fileUrl);
              if (response.ok) {
                const buffer = Buffer.from(await response.arrayBuffer());
                const filePath = await saveDocument(
                  skill.userId,
                  skill.id,
                  doc.fileName,
                  buffer
                );
                await db
                  .update(skillDocuments)
                  .set({ filePath })
                  .where(eq(skillDocuments.id, doc.id));
                console.log(`  - Downloaded and migrated: ${doc.fileName}`);
              } else {
                console.warn(
                  `  - Failed to download ${doc.fileName}: ${response.status}`
                );
              }
            } catch (err) {
              console.warn(`  - Failed to download ${doc.fileName}:`, err);
            }
          }
        } catch (err) {
          console.warn(`  - Error migrating document ${doc.fileName}:`, err);
        }
      }

      migrated++;
      console.log(`  Done.\n`);
    } catch (err) {
      failed++;
      console.error(`  FAILED to migrate skill ${skill.id}:`, err);
    }
  }

  console.log(`\nMigration complete: ${migrated} migrated, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
