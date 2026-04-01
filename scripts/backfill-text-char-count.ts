/**
 * Backfill text_char_count for existing chat_attachments that have text_url but no text_char_count.
 *
 * Usage: bun run scripts/backfill-text-char-count.ts
 */
import { db } from "../src/lib/db";
import { chatAttachments } from "../src/lib/db/schema";
import { eq, isNull, isNotNull, and } from "drizzle-orm";

async function main() {
  const rows = await db
    .select({
      id: chatAttachments.id,
      textUrl: chatAttachments.textUrl,
    })
    .from(chatAttachments)
    .where(
      and(isNotNull(chatAttachments.textUrl), isNull(chatAttachments.textCharCount))
    );

  console.log(`Found ${rows.length} attachments to backfill`);

  let success = 0;
  let failed = 0;

  for (const row of rows) {
    try {
      const res = await fetch(row.textUrl!);
      if (!res.ok) {
        console.error(`[FAIL] ${row.id}: HTTP ${res.status}`);
        failed++;
        continue;
      }
      const text = await res.text();
      const charCount = text.length;

      await db
        .update(chatAttachments)
        .set({ textCharCount: charCount })
        .where(eq(chatAttachments.id, row.id));

      success++;
      console.log(`[OK] ${row.id}: ${charCount} chars`);
    } catch (err) {
      console.error(`[FAIL] ${row.id}:`, err);
      failed++;
    }
  }

  console.log(`\nDone: ${success} updated, ${failed} failed`);
  process.exit(0);
}

main();
