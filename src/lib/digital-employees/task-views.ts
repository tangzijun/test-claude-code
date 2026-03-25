const TASK_QUICK_VIEWS = [
  "all",
  "active",
  "paused",
  "blocked",
  "archived",
  "attention",
] as const;

const TASK_ATTENTION_KINDS = ["all", "blocked", "failed", "overdue"] as const;

export type DigitalEmployeeTaskQuickView = (typeof TASK_QUICK_VIEWS)[number];
export type DigitalEmployeeTaskAttentionKind =
  (typeof TASK_ATTENTION_KINDS)[number];
export type DigitalEmployeeTaskFocusId = string | null;

export function resolveDigitalEmployeeTaskQuickView(
  value?: string | null
): DigitalEmployeeTaskQuickView {
  return TASK_QUICK_VIEWS.includes(value as DigitalEmployeeTaskQuickView)
    ? (value as DigitalEmployeeTaskQuickView)
    : "all";
}

export function resolveDigitalEmployeeTaskAttentionKind(
  value?: string | null
): DigitalEmployeeTaskAttentionKind {
  return TASK_ATTENTION_KINDS.includes(value as DigitalEmployeeTaskAttentionKind)
    ? (value as DigitalEmployeeTaskAttentionKind)
    : "all";
}

export function resolveDigitalEmployeeTaskFocusId(
  value?: string | null
): DigitalEmployeeTaskFocusId {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function buildDigitalEmployeeTaskViewHref(
  pathname: string,
  searchParams: URLSearchParams,
  quickView: DigitalEmployeeTaskQuickView,
  attentionKind: DigitalEmployeeTaskAttentionKind = "all",
  focusedTaskId: DigitalEmployeeTaskFocusId = null
) {
  const params = new URLSearchParams(searchParams.toString());

  if (quickView === "all") {
    params.delete("view");
  } else {
    params.set("view", quickView);
  }

  if (quickView !== "attention" || attentionKind === "all") {
    params.delete("attentionKind");
  } else {
    params.set("attentionKind", attentionKind);
  }

  if (focusedTaskId) {
    params.set("focusTask", focusedTaskId);
  } else {
    params.delete("focusTask");
  }

  return params.toString() ? `${pathname}?${params.toString()}` : pathname;
}
