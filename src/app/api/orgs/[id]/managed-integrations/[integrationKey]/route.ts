import { NextResponse } from "next/server";

import {
  recheckManagedIntegrationInstallation,
  saveManagedIntegrationInstallation,
} from "@/lib/digital-employees/integrations/service";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; integrationKey: string }> }
) {
  const { id: orgId, integrationKey } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { authMode?: "oauth" | "app" | "webhook" | "service_account"; config?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  if (!body.authMode || !body.config || typeof body.config !== "object") {
    return NextResponse.json({ error: "authMode and config are required" }, { status: 400 });
  }

  try {
    const result = await saveManagedIntegrationInstallation({
      orgId,
      integrationKey,
      authMode: body.authMode,
      config: body.config,
      installedBy: auth.user.id,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    const status = message.includes("is not registered") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string; integrationKey: string }> }
) {
  const { id: orgId, integrationKey } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const result = await recheckManagedIntegrationInstallation({
      orgId,
      integrationKey,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    const status =
      message.includes("is not registered") || message.includes("is not installed") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
