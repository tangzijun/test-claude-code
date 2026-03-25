import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { getSuperAdminUser } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { managedIntegrationsCatalog } from "@/lib/db/schema";

function normalizeIntegrationKey(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function parseString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function GET() {
  const admin = await getSuperAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const list = await db
    .select()
    .from(managedIntegrationsCatalog)
    .orderBy(desc(managedIntegrationsCatalog.updatedAt));

  return NextResponse.json({ list });
}

export async function POST(req: NextRequest) {
  const admin = await getSuperAdminUser();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const integrationKey = normalizeIntegrationKey(body?.integrationKey);
  const displayName = parseString(body?.displayName);
  const description = parseString(body?.description);
  const endpoint = parseString(body?.endpoint);
  const status = body?.status === "disabled" ? "disabled" : "active";

  if (!integrationKey || !/^[a-z0-9_]+$/.test(integrationKey)) {
    return NextResponse.json(
      { error: "integrationKey 仅支持小写字母、数字和下划线" },
      { status: 400 }
    );
  }

  if (!displayName || !description || !endpoint) {
    return NextResponse.json(
      { error: "displayName、description、endpoint 为必填项" },
      { status: 400 }
    );
  }

  try {
    await db.insert(managedIntegrationsCatalog).values({
      integrationKey,
      displayName,
      description,
      endpoint,
      status,
      categories: [],
      toolsSummary: [],
      isOfficial: true,
    });
  } catch {
    return NextResponse.json(
      { error: "创建 MCP 服务失败，可能是 integrationKey 已存在" },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
