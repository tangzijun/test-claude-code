"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";

interface Conversation {
  id: string;
  title: string | null;
  updatedAt: string;
}

interface AgentSidebarProps {
  orgId: string;
  agent: {
    id: string;
    name: string;
    avatarId: string | null;
    jobTitle: string | null;
    description: string | null;
  } | null;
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
  if (yesterdayItems.length)
    groups.push({ label: "昨天", items: yesterdayItems });
  if (weekItems.length) groups.push({ label: "过去一周", items: weekItems });
  if (olderItems.length) groups.push({ label: "更早", items: olderItems });

  return groups;
}

export function AgentSidebar({ agent, orgId }: AgentSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!agent) return;
    setLoading(true);
    let cancelled = false;
    const controller = new AbortController();
    (async () => {
      try {
        const params = new URLSearchParams({
          orgId,
          agentId: agent.id,
        });
        const res = await fetch(`/api/conversations?${params.toString()}`, {
          signal: controller.signal,
        });
        if (cancelled) return;
        const data = await res.json();
        if (!cancelled) setConversations(data);
      } catch {
        // aborted
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [agent, orgId]);

  if (!agent) return null;

  const groups = groupByDate(conversations);

  const beginEdit = (conversation: Conversation) => {
    if (clickTimerRef.current) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    setEditingId(conversation.id);
    setDraftTitle(conversation.title || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftTitle("");
  };

  const saveTitle = async (conversationId: string) => {
    const normalizedTitle = draftTitle.trim();
    const currentTitle =
      conversations.find((conversation) => conversation.id === conversationId)?.title || "";

    if (normalizedTitle === currentTitle) {
      cancelEdit();
      return;
    }

    setSavingId(conversationId);
    try {
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: normalizedTitle }),
      });
      if (!response.ok) {
        throw new Error("Failed to update conversation title");
      }

      setConversations((currentConversations) =>
        currentConversations.map((conversation) =>
          conversation.id === conversationId
            ? { ...conversation, title: normalizedTitle || null }
            : conversation
        )
      );
      cancelEdit();
    } catch {
      setDraftTitle(currentTitle);
      cancelEdit();
    } finally {
      setSavingId(null);
    }
  };

  const handleNewConversation = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, agentId: agent.id }),
      });
      if (!res.ok) throw new Error("Failed to create conversation");
      const conversation = await res.json();
      router.push(`/orgs/${orgId}/conversations/${conversation.id}`);
    } catch {
      setCreating(false);
    }
  };

  return (
    <aside className="hidden w-72 shrink-0 border-r border-gray-200 bg-white md:flex md:flex-col">
      {/* Agent info */}
      <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-4">
        <AgentAvatar avatarId={agent.avatarId} name={agent.name} size={40} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-gray-800 truncate">
            {agent.name}
          </div>
          {agent.description && (
            <div className="mt-1 text-xs leading-5 text-gray-400">
              {agent.description}
            </div>
          )}
        </div>
      </div>

      {/* New conversation */}
      <div className="px-3 py-3">
        <button
          type="button"
          onClick={handleNewConversation}
          disabled={creating}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-black px-3 py-2 text-sm font-medium text-white hover:bg-gray-900 transition-colors"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path d="M12 5v14m-7-7h14" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {creating ? "创建中..." : "新建对话"}
        </button>
      </div>

      {/* Conversation list */}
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
                <div className="space-y-1.5">
                  {group.items.map((conv) => (
                    <button
                      key={conv.id}
                      type="button"
                      disabled={savingId === conv.id}
                      onClick={() => {
                        if (editingId === conv.id) return;
                        if (clickTimerRef.current) {
                          window.clearTimeout(clickTimerRef.current);
                        }
                        clickTimerRef.current = window.setTimeout(() => {
                          router.push(`/orgs/${orgId}/conversations/${conv.id}`);
                          clickTimerRef.current = null;
                        }, 180);
                      }}
                      onDoubleClick={() => beginEdit(conv)}
                      className={cn(
                        "block w-full rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-gray-100 disabled:opacity-70",
                        pathname === `/orgs/${orgId}/conversations/${conv.id}`
                          ? "bg-gray-100 font-medium text-gray-800"
                          : "text-gray-600"
                      )}
                    >
                      {editingId === conv.id ? (
                        <Input
                          value={draftTitle}
                          autoFocus
                          onChange={(event) => setDraftTitle(event.target.value)}
                          onClick={(event) => event.stopPropagation()}
                          onDoubleClick={(event) => event.stopPropagation()}
                          onBlur={() => void saveTitle(conv.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              void saveTitle(conv.id);
                            }
                            if (event.key === "Escape") {
                              event.preventDefault();
                              cancelEdit();
                            }
                          }}
                          className="h-8 rounded-md bg-background text-sm"
                        />
                      ) : (
                        <p className="truncate">{conv.title || "未命名"}</p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </div>
      </ScrollArea>
    </aside>
  );
}
