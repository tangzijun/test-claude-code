import { NextResponse } from "next/server";

import { listManagedIntegrationInstallationsForOrg } from "@/lib/digital-employees/integrations/service";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: orgId } = await params;
  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const integrations = await listManagedIntegrationInstallationsForOrg(orgId);
  return NextResponse.json({ integrations });
}
