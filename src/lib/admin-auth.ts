import { eq } from "drizzle-orm";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { admins, user as userTable } from "@/lib/db/schema";

export type AdminPermissions = {
  isSuperAdmin: boolean;
  canManageOrgs: boolean;
  canViewUsageStats: boolean;
  canManageIpWhitelist: boolean;
  canManageUsers: boolean;
  canManageTeams: boolean;
  canManageSkills: boolean;
  canViewConversationStats: boolean;
  canViewUserUsage: boolean;
  canManagePlans: boolean;
  canViewAiUsageLogs: boolean;
};

const ALL_PERMISSIONS: AdminPermissions = {
  isSuperAdmin: true,
  canManageOrgs: true,
  canViewUsageStats: true,
  canManageIpWhitelist: true,
  canManageUsers: true,
  canManageTeams: true,
  canManageSkills: true,
  canViewConversationStats: true,
  canViewUserUsage: true,
  canManagePlans: true,
  canViewAiUsageLogs: true,
};

const NO_PERMISSIONS: AdminPermissions = {
  isSuperAdmin: false,
  canManageOrgs: false,
  canViewUsageStats: false,
  canManageIpWhitelist: false,
  canManageUsers: false,
  canManageTeams: false,
  canManageSkills: false,
  canViewConversationStats: false,
  canViewUserUsage: false,
  canManagePlans: false,
  canViewAiUsageLogs: false,
};

export function getAdminPhones(): string[] {
  const raw = process.env.ADMIN_PHONES ?? "";
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

export function isSuperAdminPhone(phone: string | null | undefined): boolean {
  if (!phone) return false;
  return getAdminPhones().includes(phone);
}

/** @deprecated Use isSuperAdminPhone or isAdmin instead */
export const isAdminPhone = isSuperAdminPhone;

/** Check if a user is any kind of admin (super or DB) by userId */
export async function isAdmin(userId: string): Promise<boolean> {
  // Check user's phone against env super admins
  const [userData] = await db
    .select({ phoneNumber: userTable.phoneNumber })
    .from(userTable)
    .where(eq(userTable.id, userId));

  if (userData && isSuperAdminPhone(userData.phoneNumber)) return true;

  // Check DB admins table
  const [adminRecord] = await db
    .select({ id: admins.id })
    .from(admins)
    .where(eq(admins.userId, userId));

  return !!adminRecord;
}

/** Returns the current user only if they are a super admin (env) */
export async function getSuperAdminUser() {
  const user = await getUser();
  if (!user) return null;
  if (!isSuperAdminPhone(user.phoneNumber)) return null;
  return user;
}

/** Returns the current user if they are any kind of admin (env super or DB) */
export async function getAdminUser() {
  const user = await getUser();
  if (!user) return null;

  // Super admin via env
  if (isSuperAdminPhone(user.phoneNumber)) return user;

  // DB admin
  const [adminRecord] = await db
    .select({ id: admins.id })
    .from(admins)
    .where(eq(admins.userId, user.id));

  if (adminRecord) return user;

  return null;
}

/** Get full permissions object for a user */
export async function getAdminPermissions(
  userId: string
): Promise<AdminPermissions> {
  // Check if super admin
  const [userData] = await db
    .select({ phoneNumber: userTable.phoneNumber })
    .from(userTable)
    .where(eq(userTable.id, userId));

  if (userData && isSuperAdminPhone(userData.phoneNumber)) {
    return ALL_PERMISSIONS;
  }

  // Check DB admin
  const [adminRecord] = await db
    .select({
      canManageOrgs: admins.canManageOrgs,
      canViewUsageStats: admins.canViewUsageStats,
      canManageIpWhitelist: admins.canManageIpWhitelist,
      canManageUsers: admins.canManageUsers,
      canManageTeams: admins.canManageTeams,
      canManageSkills: admins.canManageSkills,
      canViewConversationStats: admins.canViewConversationStats,
      canViewUserUsage: admins.canViewUserUsage,
      canManagePlans: admins.canManagePlans,
      canViewAiUsageLogs: admins.canViewAiUsageLogs,
    })
    .from(admins)
    .where(eq(admins.userId, userId));

  if (!adminRecord) return NO_PERMISSIONS;

  return {
    isSuperAdmin: false,
    canManageOrgs: adminRecord.canManageOrgs,
    canViewUsageStats: adminRecord.canViewUsageStats,
    canManageIpWhitelist: adminRecord.canManageIpWhitelist,
    canManageUsers: adminRecord.canManageUsers,
    canManageTeams: adminRecord.canManageTeams,
    canManageSkills: adminRecord.canManageSkills,
    canViewConversationStats: adminRecord.canViewConversationStats,
    canViewUserUsage: adminRecord.canViewUserUsage,
    canManagePlans: adminRecord.canManagePlans,
    canViewAiUsageLogs: adminRecord.canViewAiUsageLogs,
  };
}

/** Check that the current user has a specific permission. Returns the user or null. */
export async function requirePermission(
  permission: keyof AdminPermissions
) {
  const user = await getUser();
  if (!user) return null;

  const permissions = await getAdminPermissions(user.id);

  // isSuperAdmin grants everything
  if (permissions.isSuperAdmin) return user;

  if (!permissions[permission]) return null;

  return user;
}
