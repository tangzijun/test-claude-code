"use client";

import { AgentAvatar } from "@/components/ui/agent-avatar";
import { cn } from "@/lib/utils";

interface AgentBadgeCardProps {
  variant: "chat" | "console";
  name: string;
  avatarId?: string | null;
  jobTitle?: string | null;
  description?: string | null;
  category?: string | null;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function AgentBadgeCard({
  variant,
  name,
  avatarId,
  jobTitle,
  description,
  category,
  meta,
  actions,
  disabled = false,
  className,
}: AgentBadgeCardProps) {
  const isChat = variant === "chat";

  return (
    <div
      className={cn(
        "relative flex aspect-[4/5] h-full w-full flex-col rounded-[2rem] border border-stone-200/90 bg-[linear-gradient(180deg,#fffdf8_0%,#ffffff_46%,#fbfbfb_100%)] text-left shadow-[0_10px_30px_rgba(0,0,0,0.08)]",
        "before:absolute before:inset-x-6 before:top-0 before:h-20 before:bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.95),rgba(255,255,255,0))]",
        disabled && "opacity-60",
        className
      )}
    >
      <div className={cn("pointer-events-none flex justify-center", isChat ? "pt-0" : "pt-0")}>
        <div className="relative flex flex-col items-center">
          <div
            className={cn(
              "w-16 rounded-b-2xl border-x border-stone-700 bg-[#171717]",
              isChat ? "h-9" : "h-7"
            )}
          >
            <div className="mx-auto h-full w-10 border-x border-dashed border-white/20" />
          </div>
          <div className="h-2 w-1.5 bg-[#3b2323]" />
          <div className="relative -mt-0.5 flex h-5 w-[4.25rem] items-center justify-center rounded-full border-[5px] border-[#1f1f1f] bg-white px-4">
            <div className="h-2.5 w-16 rounded-full bg-white" />
          </div>
        </div>
      </div>

      <div className={cn("flex min-h-0 flex-1 flex-col", isChat ? "px-5 pb-5 pt-1" : "px-4 pb-4 pt-0.5")}>
        <div className="rounded-2xl bg-[#111111] px-4 py-2.5 text-white shadow-sm">
          <div className="truncate text-base font-semibold tracking-[0.01em]">
            {name}
          </div>
        </div>

        <div className={cn("flex min-h-0 flex-1 flex-col", isChat ? "gap-3 pt-4" : "gap-3 pt-4")}>
          <div
            className={cn(
              "overflow-hidden rounded-[1.35rem] border border-stone-200 bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]",
              isChat ? "w-fit p-2" : "w-fit p-2"
            )}
          >
            <AgentAvatar
              avatarId={avatarId}
              name={name}
              size={isChat ? 80 : 80}
              className="rounded-[1rem]"
            />
          </div>

          <div className="min-w-0 flex-1 overflow-hidden">
            {jobTitle && (
              <div
                className={cn(
                  "font-semibold tracking-tight text-stone-900",
                  isChat ? "text-base" : "text-base"
                )}
              >
                {jobTitle}
              </div>
            )}
            {description && (
              <p
                className={cn(
                  "mt-2 text-stone-500",
                  isChat ? "line-clamp-3 text-sm leading-5" : "line-clamp-2 text-sm leading-5"
                )}
              >
                {description}
              </p>
            )}
          </div>

          <div className={cn("shrink-0 border-t border-dashed border-stone-300", isChat ? "pt-3" : "pt-4")}>
            <div className="flex flex-wrap gap-2">
              {category && (
                <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-stone-500">
                  {category}
                </span>
              )}
            </div>

            {(meta || actions) && (
              <div
                className={cn(
                  "mt-4 flex items-end gap-3",
                  meta && actions ? "justify-between" : meta ? "justify-start" : "justify-end"
                )}
              >
                {meta && (
                  <div className="min-w-0 flex-1 text-xs leading-5 text-stone-500">
                    {meta}
                  </div>
                )}
                {actions && <div className="shrink-0">{actions}</div>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
