export function formatDigitalEmployeeMemorySourceLabel(
  sourceType: string | null | undefined
) {
  if (sourceType === "runtime_recommendation") {
    return "运行时推荐";
  }

  if (sourceType === "manual_governance") {
    return "页面治理";
  }

  return sourceType ?? "";
}

export function formatDigitalEmployeeExecutionSourceLabel(
  sourceType: string | null | undefined
) {
  if (sourceType === "event_run" || sourceType === "manual") {
    return "手动触发";
  }

  if (sourceType === "conversation_run" || sourceType === "conversation") {
    return "对话触发";
  }

  if (sourceType === "task_run" || sourceType === "scheduler" || sourceType == null) {
    return "调度触发";
  }

  if (sourceType === "manual_governance") {
    return "页面治理";
  }

  return sourceType;
}
