import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ipWhitelist, systemSettings } from "@/lib/db/schema";
import { requirePermission } from "@/lib/admin-auth";
import { invalidateIpCache, isIpWhitelistEnabled } from "@/lib/ip-whitelist";

export async function GET() {
  const admin = await requirePermission("canManageIpWhitelist");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [list, enabled] = await Promise.all([
    db.select().from(ipWhitelist),
    isIpWhitelistEnabled(),
  ]);

  return NextResponse.json({ list, enabled });
}

export async function POST(req: Request) {
  const admin = await requirePermission("canManageIpWhitelist");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { ip, description } = await req.json();
  if (!ip?.trim()) {
    return NextResponse.json({ error: "IP is required" }, { status: 400 });
  }

  const id = crypto.randomUUID();
  await db.insert(ipWhitelist).values({
    id,
    ip: ip.trim(),
    description: description?.trim() || null,
    createdBy: admin.id,
  });

  invalidateIpCache();

  const [record] = await db
    .select()
    .from(ipWhitelist)
    .where(eq(ipWhitelist.id, id));

  return NextResponse.json(record);
}

export async function PUT(req: Request) {
  const admin = await requirePermission("canManageIpWhitelist");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { enabled } = await req.json();
  const value = enabled ? "true" : "false";

  // Upsert
  const existing = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, "ip_whitelist_enabled"));

  if (existing.length > 0) {
    await db
      .update(systemSettings)
      .set({ value, updatedAt: new Date() })
      .where(eq(systemSettings.key, "ip_whitelist_enabled"));
  } else {
    await db.insert(systemSettings).values({
      key: "ip_whitelist_enabled",
      value,
    });
  }

  invalidateIpCache();

  return NextResponse.json({ enabled });
}
