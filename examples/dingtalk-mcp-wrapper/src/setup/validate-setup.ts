import type { DingTalkProvider } from "../providers/dingtalk-provider";
import type { DingTalkConfig, ValidationResult } from "../shared/types";

const REQUIRED_FIELDS: Array<keyof Required<DingTalkConfig>> = ["appKey", "appSecret", "agentId"];

export async function validateSetup(
  provider: DingTalkProvider,
  config: DingTalkConfig
): Promise<ValidationResult> {
  const missingFields = REQUIRED_FIELDS.filter((field) => !config[field]);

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

  return provider.validateSetup(config as Required<DingTalkConfig>);
}
