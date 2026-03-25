import { db } from "@/lib/db";
import { teamMembers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function verifyTeamMembership(teamId: string, userId: string) {
  const [membership] = await db
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, userId)
      )
    );
  return membership ?? null;
}

export async function verifyTeamOwner(teamId: string, userId: string) {
  const membership = await verifyTeamMembership(teamId, userId);
  if (!membership || membership.role !== "owner") return null;
  return membership;
}

export async function verifyTeamManager(teamId: string, userId: string) {
  const membership = await verifyTeamMembership(teamId, userId);
  if (!membership || (membership.role !== "owner" && membership.role !== "admin")) return null;
  return membership;
}

export async function getUserTeamIds(userId: string): Promise<string[]> {
  const memberships = await db
    .select({ teamId: teamMembers.teamId })
    .from(teamMembers)
    .where(eq(teamMembers.userId, userId));
  return memberships.map((m) => m.teamId);
}
