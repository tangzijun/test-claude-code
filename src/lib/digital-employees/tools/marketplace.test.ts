import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import {
  findDigitalEmployeeMarketplaceIntegration,
  listDigitalEmployeeMarketplaceIntegrations,
  registerDigitalEmployeeMarketplaceIntegration,
  resetDigitalEmployeeMarketplaceIntegrations,
} from "@/lib/digital-employees/tools/marketplace";
import { defineManagedIntegrationContract } from "@/lib/digital-employees/integrations/contracts";

describe("digital employee tool marketplace", () => {
  beforeEach(() => {
    resetDigitalEmployeeMarketplaceIntegrations();
  });

  afterEach(() => {
    resetDigitalEmployeeMarketplaceIntegrations();
  });

  it("supports managed integration registration without vendor-specific core seeds", () => {
    registerDigitalEmployeeMarketplaceIntegration({
      integrationKey: "external_messaging",
      displayName: "外部消息集成",
      description: "连接外部消息与报告能力。",
      integrationMode: "managed",
      installExperience: "guided",
      providerKind: "mcp",
      status: "active",
      categories: ["messaging"],
      toolsSummary: ["发送外部消息"],
      isOfficial: true,
    });

    expect(findDigitalEmployeeMarketplaceIntegration("external_messaging")).toMatchObject({
      integrationKey: "external_messaging",
      integrationMode: "managed",
      installExperience: "guided",
      providerKind: "mcp",
    });

    expect(
      listDigitalEmployeeMarketplaceIntegrations().map((integration) => integration.integrationKey)
    ).toContain("external_messaging");
  });

  it("defines a generic managed integration contract for external wrappers", () => {
    const contract = defineManagedIntegrationContract({
      describe() {
        return {
          integrationKey: "external_reports",
          displayName: "外部日报集成",
          integrationMode: "managed",
          installExperience: "guided",
          providerKind: "mcp",
          authMode: "oauth",
        };
      },
      getSetupSchema() {
        return {
          fields: [
            {
              key: "clientId",
              label: "Client ID",
              type: "text",
              required: true,
            },
            {
              key: "clientSecret",
              label: "Client Secret",
              type: "secret",
              required: true,
            },
            {
              key: "projectCode",
              label: "Project Code",
              type: "text",
              required: false,
            },
          ],
        };
      },
      getSetupStatus() {
        return {
          installationState: "not_started",
          healthState: "error",
          missingFields: ["clientId", "clientSecret"],
          nextAction: "fill_config",
        };
      },
    });

    expect(contract.getSetupSchema().fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "clientId",
          required: true,
        }),
        expect.objectContaining({
          key: "clientSecret",
          type: "secret",
          required: true,
        }),
        expect.objectContaining({
          key: "projectCode",
          required: false,
        }),
      ])
    );
  });
});
