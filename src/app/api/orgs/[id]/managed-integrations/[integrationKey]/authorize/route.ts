import { NextResponse } from "next/server";

import { completeManagedIntegrationAuthorization } from "@/lib/digital-employees/integrations/service";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; integrationKey: string }> }
) {
  const { id: orgId, integrationKey } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { authorizationCode?: string };
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    const result = await completeManagedIntegrationAuthorization({
      orgId,
      integrationKey,
      authorizationCode: body.authorizationCode?.trim() || "authorized-via-console",
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    const status =
      message.includes("is not registered") || message.includes("is not installed") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
