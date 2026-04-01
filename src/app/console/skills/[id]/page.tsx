import { notFound } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { readSkillMdRaw } from "@/lib/skills/filesystem";
import Link from "next/link";
import { EditSkillPageClient } from "./edit-skill-page";

export default async function EditSkillPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getUser();
  if (!user) return null;

  const [skill] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, id), eq(skills.userId, user.id)));

  if (!skill) notFound();

  // Read raw SKILL.md content if filesystem path exists
  let rawSkillMd: string | null = null;
  if (skill.dirPath) {
    try {
      rawSkillMd = await readSkillMdRaw(user.id, skill.id);
    } catch {
      // File may not exist yet for legacy skills
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/console"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        返回
      </Link>
      <EditSkillPageClient skill={skill} rawSkillMd={rawSkillMd} />
    </div>
  );
}
