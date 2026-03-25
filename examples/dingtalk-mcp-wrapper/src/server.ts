import type { DingTalkProvider } from "./providers/dingtalk-provider";
import type { ConfigStore } from "./store/config-store";
import { createManagedIntegrationServer, defineManagedIntegration } from "./core/scaffold";
import { getIntegrationDescriptor, listIntegrationTools } from "./descriptor/dingtalk-descriptor";
import { getSetupSchema } from "./setup/setup-schema";
import { getSetupStatus } from "./setup/setup-status";
import { validateSetup } from "./setup/validate-setup";

export function buildServer(deps: { provider: DingTalkProvider; store: ConfigStore }) {
  return createManagedIntegrationServer(
    defineManagedIntegration({
      metadata: {
        name: "dingtalk-mcp-wrapper-demo",
        version: "0.1.0",
      },
      descriptor: {
        describe: getIntegrationDescriptor,
        listTools: listIntegrationTools,
      },
      setup: {
        getSetupSchema,
        getSetupStatus: () => getSetupStatus(deps.store),
        validateSetup: (config) => validateSetup(deps.provider, config),
      },
      registerBusinessTools(_server) {},
    })
  );
}
