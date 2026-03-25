import { encodeManagedIntegrationCallbackState } from "@/lib/digital-employees/integrations/callback-state";

export const MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS = {
  orgId: "orgId",
  returnTo: "returnTo",
  state: "state",
  code: "code",
  error: "error",
  errorDescription: "error_description",
} as const;

export function buildManagedIntegrationCallbackHref(input: {
  integrationKey: string;
  orgId: string;
  returnTo: string;
}) {
  const url = new URL(
    `/console/managed-integrations/${input.integrationKey}/callback`,
    "https://managed-integration.local"
  );

  url.searchParams.set(MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS.orgId, input.orgId);
  url.searchParams.set(MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS.returnTo, input.returnTo);
  url.searchParams.set(
    MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS.state,
    encodeManagedIntegrationCallbackState({
      integrationKey: input.integrationKey,
      orgId: input.orgId,
      returnTo: input.returnTo,
    })
  );

  return `${url.pathname}${url.search}`;
}

export function appendManagedIntegrationCallbackContext(
  href: string,
  input: {
    integrationKey: string;
    orgId: string;
    returnTo: string;
  }
) {
  const url = href.startsWith("/")
    ? new URL(href, "https://managed-integration.local")
    : new URL(href);

  url.searchParams.set(MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS.orgId, input.orgId);
  url.searchParams.set(MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS.returnTo, input.returnTo);
  url.searchParams.set(
    MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS.state,
    encodeManagedIntegrationCallbackState({
      integrationKey: input.integrationKey,
      orgId: input.orgId,
      returnTo: input.returnTo,
    })
  );

  if (href.startsWith("/")) {
    return `${url.pathname}${url.search}`;
  }

  return url.toString();
}
