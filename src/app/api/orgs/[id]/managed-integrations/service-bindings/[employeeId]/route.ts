import { NextResponse } from "next/server";

import {
  listDigitalEmployeeServiceBindings,
  saveDigitalEmployeeServiceBinding,
} from "@/lib/digital-employees/integrations/service-bindings";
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

  const bindings = await listDigitalEmployeeServiceBindings({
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
    integrationKey?: string;
    status?: "enabled" | "disabled";
  };

  try {
    body = await req.json();
  } catch {
    body = {};
  }

  if (!body.integrationKey || !body.status) {
    return NextResponse.json(
      {
        error: "integrationKey and status are required",
      },
      { status: 400 }
    );
  }

  try {
    const result = await saveDigitalEmployeeServiceBinding({
      employeeId,
      orgId,
      integrationKey: body.integrationKey,
      status: body.status,
      createdBy: auth.user.id,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "digital employee does not belong to the target org"
    ) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    throw error;
  }
}
