import { NextResponse } from "next/server";
import { eq, sql, count } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  skills,
  skillDocuments,
  user as userTable,
  orgs,
} from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";

export async function GET() {
  const admin = await requirePermission("canManageSkills");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const list = await db
    .select({
      id: skills.id,
      name: skills.name,
      description: skills.description,
      model: skills.model,
      enabled: skills.enabled,
      systemPrompt: skills.systemPrompt,
      createdAt: skills.createdAt,
      updatedAt: skills.updatedAt,
      userName: userTable.name,
      userPhone: userTable.phoneNumber,
      orgName: orgs.name,
      documentCount: count(skillDocuments.id),
    })
    .from(skills)
    .leftJoin(userTable, eq(skills.userId, userTable.id))
    .leftJoin(orgs, eq(skills.orgId, orgs.id))
    .leftJoin(skillDocuments, eq(skills.id, skillDocuments.skillId))
    .groupBy(skills.id)
    .orderBy(sql`${skills.createdAt} DESC`);

  return NextResponse.json({ list });
}
