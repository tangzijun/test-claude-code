import type { SetupField } from "../shared/types";

export function getSetupSchema(): { fields: SetupField[] } {
  return {
    fields: [
      {
        key: "appKey",
        label: "App Key",
        type: "text",
        required: true,
        description: "钉钉应用的 appKey。",
      },
      {
        key: "appSecret",
        label: "App Secret",
        type: "secret",
        required: true,
        description: "钉钉应用的 appSecret。",
      },
      {
        key: "agentId",
        label: "Agent ID",
        type: "text",
        required: true,
        description: "钉钉应用的 agentId。",
      },
    ],
  };
}
