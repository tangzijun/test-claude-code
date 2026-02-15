import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { SkillForm } from "@/components/skills/skill-form";
import { DocumentUpload } from "@/components/skills/document-upload";
import { readSkillMdRaw } from "@/lib/skills/filesystem";

export default async function EditSkillPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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
      <SkillForm initialData={skill} initialRawContent={rawSkillMd}>
        <DocumentUpload skillId={skill.id} />
      </SkillForm>
    </div>
  );
}
