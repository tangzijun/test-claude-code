import { formatDigitalEmployeeMemorySourceLabel } from "@/lib/digital-employees/display-labels";
import { resolveDigitalEmployeeMemorySourceQuickView } from "@/lib/digital-employees/memory-views";

export type DigitalEmployeeMemoryDisplayRecord = {
  id: string;
  runId: string | null;
  memoryType: string;
  sourceType: string;
  status: string;
};

export type DigitalEmployeeMemoryBadge = {
  label: string;
  tone: "neutral" | "info";
};

export function buildDigitalEmployeeMemoryBadges(
  memory: DigitalEmployeeMemoryDisplayRecord
): DigitalEmployeeMemoryBadge[] {
  const badges: DigitalEmployeeMemoryBadge[] = [
    {
      label:
        memory.memoryType === "observation" ? "观察记忆" : memory.memoryType,
      tone: "neutral",
    },
    {
      label: formatDigitalEmployeeMemorySourceLabel(memory.sourceType),
      tone: "info",
    },
  ];

  if (memory.status === "invalidated") {
    badges.push({
      label: "已失效",
      tone: "neutral",
    });
  }

  return badges;
}

export function buildDigitalEmployeeMemorySourceLink(
  memory: DigitalEmployeeMemoryDisplayRecord,
  employeeId: string,
  focusedMemoryId?: string | null,
  focusedMemoryView?: string | null
) {
  if (!memory.runId) {
    return null;
  }

  const params = new URLSearchParams();

  if (memory.sourceType === "manual_governance") {
    params.set("view", "governance");
    params.set("governanceKind", "memory");
  }

  params.set("focusRun", memory.runId);

  if (focusedMemoryId) {
    params.set("focusMemory", focusedMemoryId);
  }

  const nextFocusedMemoryView =
    focusedMemoryView ?? resolveDigitalEmployeeMemorySourceQuickView(memory.sourceType);

  if (nextFocusedMemoryView) {
    params.set("focusMemoryView", nextFocusedMemoryView);
  }

  return {
    href: `/console/digital-employees/${employeeId}/runs?${params.toString()}`,
    label: `来源运行 · ${memory.runId}`,
  };
}
