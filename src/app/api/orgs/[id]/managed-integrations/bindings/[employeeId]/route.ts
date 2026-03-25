import { NextResponse } from "next/server";

import {
  listDigitalEmployeeToolBindings,
  saveDigitalEmployeeToolBinding,
} from "@/lib/digital-employees/integrations/bindings";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; employeeId: string }> }
) {
  const { id: orgId, employeeId } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const bindings = await listDigitalEmployeeToolBindings({
    employeeId,
    orgId,
  });
  return NextResponse.json({ bindings });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; employeeId: string }> }
) {
  const { id: orgId, employeeId } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: {
    installationId?: string;
    toolKey?: string;
    executionPolicy?: "draft_only" | "allow_execute";
    triggerPolicy?: "admin_only" | "runtime_allowed";
    status?: "enabled" | "disabled";
  };

  try {
    body = await req.json();
  } catch {
    body = {};
  }

  if (
    !body.installationId ||
    !body.toolKey ||
    !body.executionPolicy ||
    !body.triggerPolicy ||
    !body.status
  ) {
    return NextResponse.json(
      {
        error: "installationId, toolKey, executionPolicy, triggerPolicy, and status are required",
      },
      { status: 400 }
    );
  }

  try {
    const result = await saveDigitalEmployeeToolBinding({
      employeeId,
      orgId,
      installationId: body.installationId,
      toolKey: body.toolKey,
      executionPolicy: body.executionPolicy,
      triggerPolicy: body.triggerPolicy,
      status: body.status,
      createdBy: auth.user.id,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "digital employee does not belong to the target org" ||
        error.message === "managed integration installation does not belong to the target org")
    ) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    throw error;
  }
}
