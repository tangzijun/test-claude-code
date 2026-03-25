export const dynamic = "force-dynamic";

import Link from "next/link";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { teams, teamMembers } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { TeamList } from "@/components/teams/team-list";

export default async function OrgsPage() {
  const user = await getUser();
  if (!user) return null;

  const rows = await db
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      inviteCode: teams.inviteCode,
      role: teamMembers.role,
      createdAt: teams.createdAt,
      memberCount: sql<number>`(
        SELECT COUNT(*) FROM team_members
        WHERE team_id = ${teams.id}
      )`.mapWith(Number),
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teamMembers.teamId, teams.id))
    .where(eq(teamMembers.userId, user.id));

  const serialized = rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">我的团队</h1>
            <p className="text-muted-foreground">
              创建和管理你的团队，邀请成员协作
            </p>
          </div>
          <Button asChild>
            <Link href="/console/teams/new">创建团队</Link>
          </Button>
        </div>

        <TeamList initialData={serialized} />
      </div>
    </div>
  );
}
