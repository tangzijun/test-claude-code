"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Conversation {
  id: string;
  title: string | null;
  skillName: string | null;
  updatedAt: string;
}

function groupByDate(conversations: Conversation[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const groups: { label: string; items: Conversation[] }[] = [];
  const todayItems: Conversation[] = [];
  const yesterdayItems: Conversation[] = [];
  const weekItems: Conversation[] = [];
  const olderItems: Conversation[] = [];

  for (const conv of conversations) {
    const date = new Date(conv.updatedAt);
    if (date >= today) todayItems.push(conv);
    else if (date >= yesterday) yesterdayItems.push(conv);
    else if (date >= weekAgo) weekItems.push(conv);
    else olderItems.push(conv);
  }

  if (todayItems.length) groups.push({ label: "今天", items: todayItems });
  if (yesterdayItems.length) groups.push({ label: "昨天", items: yesterdayItems });
  if (weekItems.length) groups.push({ label: "过去一周", items: weekItems });
  if (olderItems.length) groups.push({ label: "更早", items: olderItems });

  return groups;
}

export function ConversationHistorySidebar({
  open,
}: {
  open: boolean;
}) {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    // Enable transition only after the initial sessionStorage-restored render has painted
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimate(true);
      });
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch("/api/conversations")
      .then((res) => res.json())
      .then((data) => setConversations(data))
      .finally(() => setLoading(false));
  }, [open]);

  const groups = groupByDate(conversations);

  return (
    <aside
      className={`h-full shrink-0 overflow-x-clip border-r border-gray-200 bg-white/95 backdrop-blur-sm shadow-[inset_-8px_0_8px_-8px_rgba(0,0,0,0.06)] ${
        animate ? "transition-[width] duration-200 ease-in-out" : ""
      } ${open ? "w-72" : "w-0 border-r-0"}`}
    >
      <div className="w-72 h-full flex flex-col">
        <div className="px-4 pt-4 pb-2">
          <h2 className="text-sm font-semibold text-gray-700">对话历史</h2>
        </div>
        <ScrollArea className="flex-1 overflow-hidden [&_[data-slot=scroll-area-viewport]>div]:!block">
          <div className="px-2 pb-4">
            {loading && (
              <p className="px-2 py-8 text-center text-sm text-gray-400">
                加载中…
              </p>
            )}
            {!loading && groups.length === 0 && (
              <p className="px-2 py-8 text-center text-sm text-gray-400">
                暂无对话记录
              </p>
            )}
            {!loading &&
              groups.map((group) => (
                <div key={group.label} className="mb-3">
                  <p className="px-2 py-1 text-xs font-medium text-gray-400">
                    {group.label}
                  </p>
                  {group.items.map((conv) => (
                    <button
                      key={conv.id}
                      type="button"
                      className="w-full min-w-0 overflow-hidden rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-gray-100"
                      onClick={() => router.push(`/chat/${conv.id}`)}
                    >
                      <p className="truncate text-gray-700">
                        {conv.title || "未命名"}
                      </p>
                      {conv.skillName && (
                        <p className="truncate text-xs text-gray-400">
                          {conv.skillName}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              ))}
          </div>
        </ScrollArea>
      </div>
    </aside>
  );
}
