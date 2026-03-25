import { NextRequest, NextResponse } from "next/server";
import { eq, sql, like, or, count } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  user,
  orgMembers,
  orgs,
  teamMembers,
  teams,
} from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

const DEFAULT_PAGE_SIZE = 15;

export async function GET(req: NextRequest) {
  const admin = await requirePermission("canManageUsers");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const search = req.nextUrl.searchParams.get("search")?.trim();
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page")) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(req.nextUrl.searchParams.get("pageSize")) || DEFAULT_PAGE_SIZE)
  );
  const offset = (page - 1) * pageSize;

  // Query users with invite code info
  const whereClause = search
    ? or(
        like(user.phoneNumber, `%${search}%`),
        like(user.name, `%${search}%`)
      )
    : undefined;

  // Get total count
  const [{ total }] = await db
    .select({ total: count() })
    .from(user)
    .where(whereClause);

  const users = await db
    .select({
      id: user.id,
      name: user.name,
      phoneNumber: user.phoneNumber,
      banned: user.banned,
      bannedAt: user.bannedAt,
      createdAt: user.createdAt,
      orgId: orgs.id,
      orgName: orgs.name,
      orgCode: orgs.code,
    })
    .from(user)
    .leftJoin(orgMembers, eq(user.id, orgMembers.userId))
    .leftJoin(orgs, eq(orgMembers.orgId, orgs.id))
    .where(whereClause)
    .orderBy(sql`${user.createdAt} DESC`)
    .limit(pageSize)
    .offset(offset);

  // Query team memberships for fetched users only
  const userIds = users.map((u) => u.id);
  let teamsByUser = new Map<string, string[]>();

  if (userIds.length > 0) {
    const teamMemberships = await db
      .select({
        userId: teamMembers.userId,
        teamName: teams.name,
      })
      .from(teamMembers)
      .innerJoin(teams, eq(teamMembers.teamId, teams.id))
      .where(sql`${teamMembers.userId} IN (${sql.join(userIds.map(id => sql`${id}`), sql`, `)})`);

    for (const m of teamMemberships) {
      const list = teamsByUser.get(m.userId) ?? [];
      list.push(m.teamName);
      teamsByUser.set(m.userId, list);
    }
  }

  const list = users.map((u) => ({
    ...u,
    teams: teamsByUser.get(u.id) ?? [],
  }));

  // Also return all orgs for the change-org feature
  const allOrgs = await db
    .select({
      id: orgs.id,
      name: orgs.name,
      code: orgs.code,
    })
    .from(orgs)
    .orderBy(orgs.name);

  return NextResponse.json({
    list,
    orgs: allOrgs,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  });
}
