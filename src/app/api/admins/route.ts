import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { admins, user } from "@/lib/db/schema";
import {
  getSuperAdminUser,
  getAdminPhones,
  isSuperAdminPhone,
} from "@/lib/admin-auth";

export async function GET() {
  const superAdmin = await getSuperAdminUser();
  if (!superAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Get super admins from env
  const adminPhones = getAdminPhones();
  const superAdmins: {
    id: string;
    userId: string;
    name: string | null;
    phoneNumber: string | null;
    isSuperAdmin: boolean;
    canManageOrgs: boolean;
    canViewUsageStats: boolean;
    canManageIpWhitelist: boolean;
    canManageUsers: boolean;
    canManageTeams: boolean;
    canManageSkills: boolean;
    canViewConversationStats: boolean;
    canViewUserUsage: boolean;
  }[] = [];

  // Fetch user records for super admin phones
  for (const phone of adminPhones) {
    const [u] = await db
      .select({ id: user.id, name: user.name, phoneNumber: user.phoneNumber })
      .from(user)
      .where(eq(user.phoneNumber, phone));
    if (u) {
      superAdmins.push({
        id: "super_" + u.id,
        userId: u.id,
        name: u.name,
        phoneNumber: u.phoneNumber,
        isSuperAdmin: true,
        canManageOrgs: true,
        canViewUsageStats: true,
        canManageIpWhitelist: true,
        canManageUsers: true,
        canManageTeams: true,
        canManageSkills: true,
        canViewConversationStats: true,
        canViewUserUsage: true,
      });
    }
  }

  // Get DB admins
  const dbAdmins = await db
    .select({
      id: admins.id,
      userId: admins.userId,
      canManageOrgs: admins.canManageOrgs,
      canViewUsageStats: admins.canViewUsageStats,
      canManageIpWhitelist: admins.canManageIpWhitelist,
      canManageUsers: admins.canManageUsers,
      canManageTeams: admins.canManageTeams,
      canManageSkills: admins.canManageSkills,
      canViewConversationStats: admins.canViewConversationStats,
      canViewUserUsage: admins.canViewUserUsage,
      name: user.name,
      phoneNumber: user.phoneNumber,
    })
    .from(admins)
    .innerJoin(user, eq(admins.userId, user.id));

  // Filter out DB admins that are also super admins (avoid duplicates)
  const dbAdminList = dbAdmins
    .filter((a) => !isSuperAdminPhone(a.phoneNumber))
    .map((a) => ({
      id: a.id,
      userId: a.userId,
      name: a.name,
      phoneNumber: a.phoneNumber,
      isSuperAdmin: false,
      canManageOrgs: a.canManageOrgs,
      canViewUsageStats: a.canViewUsageStats,
      canManageIpWhitelist: a.canManageIpWhitelist,
      canManageUsers: a.canManageUsers,
      canManageTeams: a.canManageTeams,
      canManageSkills: a.canManageSkills,
      canViewConversationStats: a.canViewConversationStats,
      canViewUserUsage: a.canViewUserUsage,
    }));

  return NextResponse.json({ list: [...superAdmins, ...dbAdminList] });
}

export async function POST(req: Request) {
  const superAdmin = await getSuperAdminUser();
  if (!superAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { phoneNumber } = await req.json();
  if (!phoneNumber?.trim()) {
    return NextResponse.json(
      { error: "手机号不能为空" },
      { status: 400 }
    );
  }

  const phone = phoneNumber.trim();

  // Can't add super admin phone as DB admin
  if (isSuperAdminPhone(phone)) {
    return NextResponse.json(
      { error: "该手机号已是超级管理员" },
      { status: 400 }
    );
  }

  // Find user by phone
  const [targetUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.phoneNumber, phone));

  if (!targetUser) {
    return NextResponse.json(
      { error: "未找到该手机号对应的用户" },
      { status: 404 }
    );
  }

  // Check if already an admin
  const [existing] = await db
    .select({ id: admins.id })
    .from(admins)
    .where(eq(admins.userId, targetUser.id));

  if (existing) {
    return NextResponse.json(
      { error: "该用户已是管理员" },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  await db.insert(admins).values({
    id,
    userId: targetUser.id,
    createdBy: superAdmin.id,
  });

  return NextResponse.json({ success: true });
}
