import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { SkillCard } from "@/components/skills/skill-card";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const userSkills = await db
    .select()
    .from(skills)
    .where(eq(skills.userId, user.id))
    .orderBy(desc(skills.createdAt));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Skills</h1>
          <p className="text-muted-foreground">
            Create and manage your custom AI skills
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/skills/new">Create Skill</Link>
        </Button>
      </div>

      {userSkills.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
          <h3 className="text-lg font-semibold">No skills yet</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Create your first AI skill to get started
          </p>
          <Button asChild className="mt-4">
            <Link href="/dashboard/skills/new">Create Your First Skill</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {userSkills.map((skill) => (
            <SkillCard key={skill.id} skill={skill} />
          ))}
        </div>
      )}
    </div>
  );
}
