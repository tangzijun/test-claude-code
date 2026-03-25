import Link from "next/link";
import type { DigitalEmployeeDirectoryItem } from "@/lib/digital-employees/service";

type DigitalEmployeeListProps = {
  items: DigitalEmployeeDirectoryItem[];
  selectionHint?: {
    integrationKey?: string;
    toolKey?: string;
  };
};

export function DigitalEmployeeList({ items, selectionHint }: DigitalEmployeeListProps) {
  const managedIntegrationAnchor = "#managed-integrations";

  if (items.length === 0) {
    return (
      <div className="rounded-xl border bg-white p-6">
        <p className="text-sm text-muted-foreground">
          当前组织还没有数字员工，先创建一个吧。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {selectionHint?.toolKey ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <span className="font-medium">来自托管集成：</span>
          请打开目标数字员工详情页继续启用托管集成工具
          <span className="mx-1 font-medium">{selectionHint.toolKey}</span>
          。
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <div key={item.id} className="rounded-xl border bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{item.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{item.identity}</p>
            </div>
            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
              {item.status}
            </span>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            {item.responsibilitySummary}
          </p>

          <div className="mt-5 flex items-center gap-3">
            <Link
              href={
                selectionHint?.toolKey
                  ? `/console/digital-employees/${item.id}?integrationKey=${encodeURIComponent(
                      selectionHint.integrationKey ?? ""
                    )}&toolKey=${encodeURIComponent(selectionHint.toolKey)}${managedIntegrationAnchor}`
                  : `/console/digital-employees/${item.id}`
              }
              className="rounded-lg border px-4 py-2 text-sm font-medium"
            >
              查看详情
            </Link>
            <Link
              href={`/digital-employees/${item.id}/chat`}
              className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700"
            >
              进入对话
            </Link>
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}
