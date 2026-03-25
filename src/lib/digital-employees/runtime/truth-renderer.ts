import type { TruthState } from "@/lib/digital-employees/types";

export function renderTruthState(input: {
  executionStatus: "success" | "partial_success" | "failed" | "blocked";
  effectType:
    | "read_only"
    | "draft_created"
    | "state_changed"
    | "external_delivered"
    | "no_effect";
  reason?: string;
}): {
  state: TruthState;
  reason: string;
} {
  if (input.executionStatus === "blocked" || input.executionStatus === "failed") {
    return {
      state: "未完成",
      reason: input.reason ?? "系统未完成该动作",
    };
  }

  if (input.effectType === "state_changed") {
    return {
      state: "已创建",
      reason: input.reason ?? "系统已完成内部对象创建或更新",
    };
  }

  if (input.effectType === "external_delivered") {
    return {
      state: "已执行",
      reason: input.reason ?? "系统已完成外部动作执行",
    };
  }

  if (input.effectType === "draft_created") {
    return {
      state: "已生成草稿",
      reason: input.reason ?? "系统已生成结构化草稿",
    };
  }

  return {
    state: "已理解",
    reason: input.reason ?? "系统已理解当前请求",
  };
}
