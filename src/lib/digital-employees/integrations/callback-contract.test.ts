import { describe, expect, it } from "bun:test";

import {
  buildManagedIntegrationCallbackHref,
  MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS,
} from "@/lib/digital-employees/integrations/callback-contract";

describe("managed integration callback contract", () => {
  it("builds a callback href with the documented query keys", () => {
    const href = buildManagedIntegrationCallbackHref({
      integrationKey: "external_messaging",
      orgId: "org_1",
      returnTo: "/console/digital-employees/employee_1",
    });

    expect(href).toContain("/console/managed-integrations/external_messaging/callback?");
    expect(href).toContain(`${MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS.orgId}=org_1`);
    expect(href).toContain(
      `${MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS.returnTo}=%2Fconsole%2Fdigital-employees%2Femployee_1`
    );
    expect(href).toContain(`${MANAGED_INTEGRATION_CALLBACK_QUERY_KEYS.state}=`);
  });
});
