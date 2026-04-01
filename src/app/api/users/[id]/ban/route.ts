import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { user, admins } from "@/lib/db/schema";
import { getSuperAdminUser, isSuperAdminPhone } from "@/lib/admin-auth";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getSuperAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  // Check target user exists
  const [targetUser] = await db
    .select({ id: user.id, phoneNumber: user.phoneNumber })
    .from(user)
    .where(eq(user.id, id));

  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Don't allow banning super admins
  if (isSuperAdminPhone(targetUser.phoneNumber)) {
    return NextResponse.json(
      { error: "Cannot ban a super admin" },
      { status: 400 }
    );
  }

  // Don't allow banning DB admins
  const [adminRecord] = await db
    .select({ id: admins.id })
    .from(admins)
    .where(eq(admins.userId, id));

  if (adminRecord) {
    return NextResponse.json(
      { error: "Cannot ban an admin" },
      { status: 400 }
    );
  }

  await db
    .update(user)
    .set({ banned: true, bannedAt: new Date() })
    .where(eq(user.id, id));

  return NextResponse.json({ success: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getSuperAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  await db
    .update(user)
    .set({ banned: false, bannedAt: null })
    .where(eq(user.id, id));

  return NextResponse.json({ success: true });
}
