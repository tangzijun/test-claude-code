import type { ConfigStore } from "../store/config-store";
import type { DingTalkConfig, SetupStatus } from "../shared/types";

const DINGTALK_WRAPPER_BASE_URL =
  process.env.DINGTALK_WRAPPER_BASE_URL || "http://localhost:4318";
const DINGTALK_AUTHORIZE_URL = `${DINGTALK_WRAPPER_BASE_URL}/managed-integration/authorize/start`;

function getMissingFields(config: DingTalkConfig | null): string[] {
  const requiredFields: Array<keyof Required<DingTalkConfig>> = ["appKey", "appSecret", "agentId"];

  return requiredFields.filter((field) => !config?.[field]);
}

export async function getSetupStatus(store: ConfigStore): Promise<SetupStatus> {
  const [config, authorized] = await Promise.all([store.getConfig(), store.isAuthorized()]);
  const missingFields = getMissingFields(config);

  if (!config || Object.keys(config).length === 0) {
    return {
      installationState: "not_started",
      healthState: "unknown",
      missingFields,
      nextAction: "fill_config",
      message: "钉钉集成尚未开始配置。",
    };
  }

  if (missingFields.length > 0) {
    return {
      installationState: "needs_config",
      healthState: "unknown",
      missingFields,
      nextAction: "fill_config",
      message: "钉钉集成配置未完成，请补全必填字段。",
    };
  }

  if (!authorized) {
    return {
      installationState: "needs_auth",
      healthState: "reauth_required",
      missingFields: [],
      nextAction: "open_oauth",
      actionLabel: "前往钉钉完成授权",
      actionUrl: DINGTALK_AUTHORIZE_URL,
      message: "钉钉集成配置已保存，请先完成外部授权。",
    };
  }

  return {
    installationState: "ready",
    healthState: "ok",
    missingFields: [],
    nextAction: "none",
    message: "钉钉集成已就绪，可继续绑定工具。",
  };
}

export function assertReadyConfig(
  config: DingTalkConfig | null,
  authorized: boolean
): Required<DingTalkConfig> | null {
  const missingFields = getMissingFields(config);

  if (missingFields.length > 0 || !config || !authorized) {
    return null;
  }

  return config as Required<DingTalkConfig>;
}
