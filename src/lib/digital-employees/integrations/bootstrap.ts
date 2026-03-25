import { db } from "@/lib/db";
import { managedIntegrationsCatalog } from "@/lib/db/schema";
import {
  defineManagedIntegrationContract,
  findManagedIntegrationContract,
  registerManagedIntegrationContract,
} from "@/lib/digital-employees/integrations/contracts";
import {
  findDigitalEmployeeMarketplaceIntegration,
  registerDigitalEmployeeMarketplaceIntegration,
} from "@/lib/digital-employees/tools/marketplace";
import {
  findDigitalEmployeeToolDefinition,
  registerDigitalEmployeeExternalToolDefinition,
} from "@/lib/digital-employees/tools/registry";

let hasBootstrappedManagedIntegrations = false;

async function seedDevelopmentManagedIntegrationsCatalog() {
  await db
    .insert(managedIntegrationsCatalog)
    .values({
      integrationKey: "external_messaging",
      displayName: "外部消息集成",
      description: "通过托管工具服务接入外部消息发送和日报拉取能力。",
      endpoint: "http://localhost:4318",
      integrationMode: "managed",
      providerKind: "mcp",
      installExperience: "guided",
      status: "active",
      categories: ["messaging", "reports"],
      toolsSummary: ["发送外部消息", "拉取外部日报"],
      isOfficial: false,
    })
    .onDuplicateKeyUpdate({
      set: {
        displayName: "外部消息集成",
        description: "通过托管工具服务接入外部消息发送和日报拉取能力。",
        endpoint: "http://localhost:4318",
        integrationMode: "managed",
        providerKind: "mcp",
        installExperience: "guided",
        status: "active",
        categories: ["messaging", "reports"],
        toolsSummary: ["发送外部消息", "拉取外部日报"],
        isOfficial: false,
        updatedAt: new Date(),
      },
    });
}

function registerDevelopmentManagedIntegrations() {
  if (!findDigitalEmployeeMarketplaceIntegration("external_messaging")) {
    registerDigitalEmployeeMarketplaceIntegration({
      integrationKey: "external_messaging",
      displayName: "外部消息集成",
      description: "通过托管工具服务接入外部消息发送和日报拉取能力。",
      integrationMode: "managed",
      providerKind: "mcp",
      installExperience: "guided",
      status: "active",
      categories: ["messaging", "reports"],
      toolsSummary: ["发送外部消息", "拉取外部日报"],
      isOfficial: false,
    });
  }

  if (!findManagedIntegrationContract("external_messaging")) {
    registerManagedIntegrationContract(
      defineManagedIntegrationContract({
        describe() {
          return {
            integrationKey: "external_messaging",
            displayName: "外部消息集成",
            integrationMode: "managed",
            installExperience: "guided",
            providerKind: "mcp",
            authMode: "oauth",
          };
        },
        getSetupSchema() {
          return {
            fields: [
              { key: "appKey", label: "App Key", type: "text", required: true },
              { key: "appSecret", label: "App Secret", type: "secret", required: true },
              { key: "agentId", label: "Agent ID", type: "text", required: true },
            ],
          };
        },
        getSetupStatus(input) {
          const config = input.installation?.config ?? null;
          const missingFields = ["appKey", "appSecret", "agentId"].filter((field) => {
            const value = config?.[field];
            return typeof value !== "string" || value.trim().length === 0;
          });

          if (!input.installation || missingFields.length > 0) {
            return {
              installationState: input.installation ? "needs_config" : "not_started",
              healthState: "unknown",
              missingFields,
              nextAction: "fill_config",
            };
          }

          if (input.installation.healthState === "reauth_required") {
            return {
              installationState: "needs_auth",
              healthState: "reauth_required",
              missingFields: [],
              nextAction: "open_oauth",
              actionLabel: "前往外部消息平台授权",
              actionUrl: "/console/managed-integrations/external_messaging/callback",
            };
          }

          if (input.installation.healthState === "ok") {
            return {
              installationState: "ready",
              healthState: "ok",
              missingFields: [],
              nextAction: "none",
            };
          }

          return {
            installationState: "error",
            healthState: "error",
            missingFields: [],
            nextAction: "recheck",
          };
        },
        validateSetup(config) {
          const missingFields = ["appKey", "appSecret", "agentId"].filter((field) => {
            const value = config[field];
            return typeof value !== "string" || value.trim().length === 0;
          });

          if (missingFields.length > 0) {
            return {
              valid: false,
              healthState: "error",
              grantedScopes: [],
              errors: missingFields.map((field) => ({
                field,
                message: "缺少必填配置项",
              })),
            };
          }

          const authorizationCode =
            typeof config.authorizationCode === "string" ? config.authorizationCode.trim() : "";

          if (!authorizationCode) {
            return {
              valid: true,
              healthState: "reauth_required",
              grantedScopes: [],
              errors: [],
            };
          }

          return {
            valid: true,
            healthState: "ok",
            grantedScopes: ["external.message.send", "external.report.fetch"],
            errors: [],
          };
        },
      })
    );
  }

  if (!findDigitalEmployeeToolDefinition("external.message.send")) {
    registerDigitalEmployeeExternalToolDefinition({
      toolKey: "external.message.send",
      integrationKey: "external_messaging",
      category: "delivery_action",
      providerType: "mcp",
      kind: "deliver",
      sideEffectLevel: "external",
      purpose: "发送外部消息",
      riskLevel: "high",
      mode: "draft_then_execute",
      executionMode: "draft_then_execute",
      supportsImmediateExecution: true,
      producesRunAudit: true,
      whenToUse: "需要向明确对象发送外部通知时",
      doNotClaim: "在系统确认前不要声称外部消息已发送",
    });
  }

  if (!findDigitalEmployeeToolDefinition("external.report.fetch")) {
    registerDigitalEmployeeExternalToolDefinition({
      toolKey: "external.report.fetch",
      integrationKey: "external_messaging",
      category: "read_action",
      providerType: "mcp",
      kind: "read",
      sideEffectLevel: "none",
      purpose: "拉取外部日报",
      riskLevel: "medium",
      mode: "read",
      executionMode: "direct",
      supportsImmediateExecution: true,
      producesRunAudit: true,
      whenToUse: "需要补充外部日报上下文时",
      doNotClaim: "不要把查询结果说成已执行外部动作",
    });
  }
}

export async function ensureManagedIntegrationBootstrap() {
  if (hasBootstrappedManagedIntegrations) {
    return;
  }

  hasBootstrappedManagedIntegrations = true;

  if (process.env.NODE_ENV === "development") {
    await seedDevelopmentManagedIntegrationsCatalog();
    registerDevelopmentManagedIntegrations();
  }
}

export function resetManagedIntegrationBootstrap() {
  hasBootstrappedManagedIntegrations = false;
}
