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
          <h1 className="text-2xl font-bold">我的技能</h1>
          <p className="text-muted-foreground">
            创建和管理你的自定义 AI 技能
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/skills/new">创建技能</Link>
        </Button>
      </div>

      {userSkills.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
          <h3 className="text-lg font-semibold">还没有技能</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            创建你的第一个 AI 技能开始使用
          </p>
          <Button asChild className="mt-4">
            <Link href="/dashboard/skills/new">创建第一个技能</Link>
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
