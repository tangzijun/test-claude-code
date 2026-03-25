import type { TruthState } from "@/lib/digital-employees/types";
import type {
  IdentityUpdateDraft,
  TaskDelegationDraft,
} from "@/lib/digital-employees/os-protocols";

export type RuntimeExecutionResult = {
  status: "success" | "partial_success" | "failed" | "blocked";
  effectType:
    | "read_only"
    | "draft_created"
    | "state_changed"
    | "external_delivered"
    | "no_effect";
  truthStateHint: TruthState;
  resourceId: string | null;
  summary: string;
  payload: Record<string, unknown> | null;
};

export function executeRuntimeDraft(input: {
  kind: "identity_update" | "task_delegation";
  draft: IdentityUpdateDraft | TaskDelegationDraft;
}): RuntimeExecutionResult {
  if (input.kind === "identity_update") {
    const draft = input.draft as IdentityUpdateDraft;
    return {
      status: draft.readyToExecute ? "success" : "blocked",
      effectType: draft.readyToExecute ? "state_changed" : "draft_created",
      truthStateHint: draft.readyToExecute ? "已创建" : "未完成",
      resourceId: draft.readyToExecute ? crypto.randomUUID() : null,
      summary: draft.readyToExecute
        ? "数字员工设定已更新"
        : "数字员工设定草稿尚未满足执行条件",
      payload: {
        patch: draft.patch,
      },
    };
  }

  const draft = input.draft as TaskDelegationDraft;
  return {
    status: draft.readyToExecute ? "success" : "blocked",
    effectType: draft.readyToExecute ? "state_changed" : "draft_created",
    truthStateHint: draft.readyToExecute ? "已创建" : "未完成",
    resourceId: draft.readyToExecute ? crypto.randomUUID() : null,
    summary: draft.readyToExecute
      ? draft.operation === "update"
        ? "长期任务已更新"
        : "长期任务已创建"
      : "长期任务草稿尚未满足执行条件",
    payload: {
      operation: draft.operation,
      taskType: draft.taskType,
      schedule: draft.schedule,
      targetAudience: draft.targetAudience,
      deliveryChannel: draft.deliveryChannel,
    },
  };
}
