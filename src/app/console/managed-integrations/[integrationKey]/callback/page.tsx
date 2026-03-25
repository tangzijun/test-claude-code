import { redirect } from "next/navigation";
import { decodeManagedIntegrationCallbackState } from "@/lib/digital-employees/integrations/callback-state";

export default async function ManagedIntegrationCallbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ integrationKey: string }>;
  searchParams: Promise<{
    orgId?: string;
    returnTo?: string;
    state?: string;
    code?: string;
    error?: string;
    error_description?: string;
  }>;
}) {
  const { integrationKey } = await params;
  const { orgId, returnTo, state, code, error, error_description } = await searchParams;

  const decodedState = state ? decodeManagedIntegrationCallbackState(state) : null;
  if (state && (!decodedState || decodedState.integrationKey !== integrationKey)) {
    redirect("/console/digital-employees");
  }

  const resolvedOrgId = decodedState?.orgId ?? orgId;
  const resolvedReturnTo = decodedState?.returnTo ?? returnTo;

  if (!resolvedOrgId) {
    redirect("/console/digital-employees");
  }

  const url = new URL(
    `/console/managed-integrations/${integrationKey}/authorize`,
    "https://managed-integration.local"
  );
  url.searchParams.set("orgId", resolvedOrgId);

  if (resolvedReturnTo) {
    url.searchParams.set("returnTo", resolvedReturnTo);
  }

  if (code) {
    url.searchParams.set("code", code);
  }

  const authorizationError = error_description?.trim() || error?.trim();
  if (authorizationError) {
    url.searchParams.set("error", authorizationError);
  }

  redirect(`${url.pathname}${url.search}`);
}
