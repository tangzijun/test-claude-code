export type DigitalEmployeeMemoryQuickView =
  | "all"
  | "observations"
  | "invalidated"
  | "manual_governance"
  | "runtime_recommendation"
  | "recent";

export function resolveDigitalEmployeeMemoryQuickView(
  value: string | null | undefined
): DigitalEmployeeMemoryQuickView {
  if (
    value === "observations" ||
    value === "invalidated" ||
    value === "manual_governance" ||
    value === "runtime_recommendation" ||
    value === "recent"
  ) {
    return value;
  }

  return "all";
}

export function resolveDigitalEmployeeMemorySourceQuickView(
  sourceType: string | null | undefined
): Extract<
  DigitalEmployeeMemoryQuickView,
  "runtime_recommendation" | "manual_governance" | "recent"
> {
  if (sourceType === "runtime_recommendation") {
    return "runtime_recommendation";
  }

  if (sourceType === "manual_governance") {
    return "manual_governance";
  }

  return "recent";
}
