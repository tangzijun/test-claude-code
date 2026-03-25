import Link from "next/link";
import { formatTaskRunTimestamp } from "@/components/digital-employees/list-formatters";
import {
  resolveDigitalEmployeeMemorySourceQuickView,
  type DigitalEmployeeMemoryQuickView,
} from "@/lib/digital-employees/memory-views";
import {
  buildDigitalEmployeeMemoryBadges,
  buildDigitalEmployeeMemorySourceLink,
} from "@/lib/digital-employees/memory-display";

type DigitalEmployeeMemoryPreviewProps = {
  employeeId: string;
  memories: Array<{
    id: string;
    runId: string | null;
    memoryType: string;
    summary: string;
    rationale: string | null;
    sourceType: string;
    status: string;
    invalidatedAt: Date | null;
    invalidatedBy: string | null;
    createdAt: Date;
  }>;
};

type DigitalEmployeeMemoryPreviewListContext = {
  href: string;
  label: string;
  description: string;
};

export function getDigitalEmployeeMemoryPreview(
  memories: DigitalEmployeeMemoryPreviewProps["memories"],
  limit = 3
) {
  return memories
    .filter((memory) => memory.status === "active")
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
    .slice(0, limit);
}

export function buildDigitalEmployeeMemoryPreviewLink(
  employeeId: string,
  memory: DigitalEmployeeMemoryPreviewProps["memories"][number]
) {
  const quickView = resolveDigitalEmployeeMemoryPreviewQuickView(memory);

  return `/console/digital-employees/${employeeId}/memories?view=${quickView}&focusMemory=${memory.id}`;
}

export function resolveDigitalEmployeeMemoryPreviewQuickView(
  memory: DigitalEmployeeMemoryPreviewProps["memories"][number]
): DigitalEmployeeMemoryQuickView {
  return resolveDigitalEmployeeMemorySourceQuickView(memory.sourceType);
}

export function buildDigitalEmployeeMemoryPreviewListLink(
  employeeId: string,
  memories: DigitalEmployeeMemoryPreviewProps["memories"]
) {
  return buildDigitalEmployeeMemoryPreviewListContext(employeeId, memories).href;
}

export function buildDigitalEmployeeMemoryPreviewListContext(
  employeeId: string,
  memories: DigitalEmployeeMemoryPreviewProps["memories"]
): DigitalEmployeeMemoryPreviewListContext {
  const latestMemory = getDigitalEmployeeMemoryPreview(memories, 1)[0];
  const latestInvalidatedMemory = [...memories]
    .filter((memory) => memory.status === "invalidated")
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())[0];

  if (!latestMemory) {
    if (latestInvalidatedMemory) {
      return {
        href: `/console/digital-employees/${employeeId}/memories?view=invalidated&focusMemory=${latestInvalidatedMemory.id}`,
        label: "查看全部记忆",
        description: "当前只剩失效记忆，打开后会定位到最近一条已失效记忆。",
      };
    }

    return {
      href: `/console/digital-employees/${employeeId}/memories?view=recent`,
      label: "查看全部记忆",
      description: "前往记忆列表查看所有长期记忆。",
    };
  }

  return {
    href: buildDigitalEmployeeMemoryPreviewLink(employeeId, latestMemory),
    label: "查看全部记忆",
    description: "打开后会定位到最新一条记忆，并尽量带到最匹配的记忆视图。",
  };
}

export function getDigitalEmployeeMemoryPreviewEmptyState(
  memories: DigitalEmployeeMemoryPreviewProps["memories"]
) {
  const hasInvalidatedMemories = memories.some(
    (memory) => memory.status === "invalidated"
  );

  if (hasInvalidatedMemories) {
    return "当前没有有效长期记忆，但仍可前往长期记忆页回看已失效记录。";
  }

  return "还没有长期记忆，后续对话、治理动作和调度执行会在这里留下沉淀。";
}

export function DigitalEmployeeMemoryPreview({
  employeeId,
  memories,
}: DigitalEmployeeMemoryPreviewProps) {
  const previewMemories = getDigitalEmployeeMemoryPreview(memories);
  const previewListContext = buildDigitalEmployeeMemoryPreviewListContext(
    employeeId,
    memories
  );

  return (
    <section className="rounded-xl border bg-white p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">最近记忆</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            最近沉淀下来的长期记忆，可快速回看它最近学到了什么。
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Link
            href={previewListContext.href}
            className="rounded-lg border px-3 py-2 text-sm font-medium"
          >
            {previewListContext.label}
          </Link>
          <p className="max-w-[16rem] text-right text-xs text-muted-foreground">
            {previewListContext.description}
          </p>
        </div>
      </div>

      {previewMemories.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">
          {getDigitalEmployeeMemoryPreviewEmptyState(memories)}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {previewMemories.map((memory) => {
            const sourceLink = buildDigitalEmployeeMemorySourceLink(
              memory,
              employeeId,
              memory.id,
              resolveDigitalEmployeeMemoryPreviewQuickView(memory)
            );

            return (
              <div key={memory.id} className="rounded-lg border bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium text-slate-900">
                      {memory.summary}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {buildDigitalEmployeeMemoryBadges(memory).map((badge) => (
                        <span
                          key={`${memory.id}-${badge.label}`}
                          className={
                            badge.tone === "info"
                              ? "rounded-full bg-sky-100 px-2.5 py-1 text-xs font-medium text-sky-700"
                              : "rounded-full bg-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                          }
                        >
                          {badge.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
                    {formatTaskRunTimestamp(memory.createdAt)}
                  </span>
                </div>

                {memory.rationale ? (
                  <p className="mt-3 text-sm text-slate-600">{memory.rationale}</p>
                ) : null}

                {sourceLink ? (
                  <div className="mt-3 flex flex-wrap gap-3">
                    <Link
                      href={buildDigitalEmployeeMemoryPreviewLink(employeeId, memory)}
                      className="inline-flex text-sm font-medium text-slate-700 hover:text-slate-900"
                    >
                      查看记忆
                    </Link>
                    <Link
                      href={sourceLink.href}
                      className="inline-flex text-sm font-medium text-sky-700 hover:text-sky-800"
                    >
                      {sourceLink.label}
                    </Link>
                  </div>
                ) : (
                  <Link
                    href={buildDigitalEmployeeMemoryPreviewLink(employeeId, memory)}
                    className="mt-3 inline-flex text-sm font-medium text-slate-700 hover:text-slate-900"
                  >
                    查看记忆
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
