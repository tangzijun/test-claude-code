import type { ToolPromptContext } from "@/lib/digital-employees/os-types";

type DigitalEmployeeToolListProps = {
  tools: ToolPromptContext[];
};

type ToolBadge = {
  label: string;
  tone: "neutral" | "warning";
};

export function buildDigitalEmployeeToolBadges(
  tool: ToolPromptContext
): ToolBadge[] {
  return [
    {
      label: `${tool.riskLevel} risk`,
      tone: tool.riskLevel === "high" ? "warning" : "neutral",
    },
    {
      label: tool.mode,
      tone: "neutral",
    },
  ];
}

export function DigitalEmployeeToolList({
  tools,
}: DigitalEmployeeToolListProps) {
  return (
    <section className="rounded-xl border bg-white p-6">
      <h2 className="text-lg font-semibold">工具能力</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        当前数字员工在 foundation 阶段可使用的系统能力与执行边界。
      </p>

      <div className="mt-4 space-y-3">
        {tools.map((tool) => (
          <div key={tool.name} className="rounded-lg border bg-slate-50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium text-slate-900">
                  {tool.purpose}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">{tool.name}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {buildDigitalEmployeeToolBadges(tool).map((badge) => (
                  <span
                    key={`${tool.name}-${badge.label}`}
                    className={
                      badge.tone === "warning"
                        ? "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800"
                        : "rounded-full bg-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                    }
                  >
                    {badge.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-3 space-y-2 text-sm text-slate-700">
              <p>
                <span className="font-medium">适用时机：</span>
                {tool.whenToUse}
              </p>
              <p>
                <span className="font-medium">不要声称：</span>
                {tool.doNotClaim}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
