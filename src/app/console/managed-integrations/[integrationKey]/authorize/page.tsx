import { redirect } from "next/navigation";

import { ManagedIntegrationAuthorizeClient } from "@/components/digital-employees/managed-integration-authorize-client";
import { getManagedIntegrationInstallationForOrg } from "@/lib/digital-employees/integrations/service";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export default async function ManagedIntegrationAuthorizePage({
  params,
  searchParams,
}: {
  params: Promise<{ integrationKey: string }>;
  searchParams: Promise<{
    orgId?: string;
    returnTo?: string;
    code?: string;
    error?: string;
  }>;
}) {
  const { integrationKey } = await params;
  const { orgId, returnTo, code, error } = await searchParams;

  if (!orgId) {
    redirect("/console/digital-employees");
  }

  const auth = await requireOrgOwnerOrAdmin(orgId);
  if (!auth) {
    redirect("/console/digital-employees");
  }

  const record = await getManagedIntegrationInstallationForOrg({
    orgId,
    integrationKey,
  });

  if (!record) {
    redirect("/console/digital-employees");
  }

  if (record.setupStatus.installationState !== "needs_auth") {
    redirect(returnTo || "/console/digital-employees");
  }

  return (
    <ManagedIntegrationAuthorizeClient
      orgId={orgId}
      integrationKey={integrationKey}
      returnTo={returnTo || "/console/digital-employees"}
      integrationName={record.integration.displayName}
      setupStatus={record.setupStatus}
      tools={record.tools}
      capabilityScope={record.installation?.capabilityScope ?? []}
      lastError={record.installation?.lastError ?? null}
      authorizationCode={code ?? null}
      authorizationError={error ?? null}
    />
  );
}
