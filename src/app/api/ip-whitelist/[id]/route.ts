import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ipWhitelist } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";
import { invalidateIpCache } from "@/lib/ip-whitelist";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requirePermission("canManageIpWhitelist");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  await db.delete(ipWhitelist).where(eq(ipWhitelist.id, id));

  invalidateIpCache();

  return NextResponse.json({ success: true });
}
