import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { getSuperAdminUser } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { managedIntegrationsCatalog } from "@/lib/db/schema";

function parseString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ integrationKey: string }> }
) {
  const admin = await getSuperAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { integrationKey } = await params;
  const body = await req.json().catch(() => null);
  const displayName = parseString(body?.displayName);
  const description = parseString(body?.description);
  const endpoint = parseString(body?.endpoint);
  const status = body?.status === "disabled" ? "disabled" : "active";

  if (!displayName || !description || !endpoint) {
    return NextResponse.json(
      { error: "displayName、description、endpoint 为必填项" },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select({ id: managedIntegrationsCatalog.id })
    .from(managedIntegrationsCatalog)
    .where(eq(managedIntegrationsCatalog.integrationKey, integrationKey));

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db
    .update(managedIntegrationsCatalog)
    .set({
      displayName,
      description,
      endpoint,
      status,
      updatedAt: new Date(),
    })
    .where(eq(managedIntegrationsCatalog.integrationKey, integrationKey));

  return NextResponse.json({ ok: true });
}
