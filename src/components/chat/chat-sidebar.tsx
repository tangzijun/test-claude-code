"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

interface Conversation {
  id: string;
  title: string | null;
  skillName: string;
  updatedAt: string;
}

interface ChatSidebarProps {
  conversations: Conversation[];
  skillId?: string;
}

export function ChatSidebar({ conversations, skillId }: ChatSidebarProps) {
  const pathname = usePathname();

  // Group conversations by date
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

  if (todayItems.length) groups.push({ label: "Today", items: todayItems });
  if (yesterdayItems.length)
    groups.push({ label: "Yesterday", items: yesterdayItems });
  if (weekItems.length) groups.push({ label: "Past Week", items: weekItems });
  if (olderItems.length) groups.push({ label: "Older", items: olderItems });

  return (
    <aside className="hidden w-64 shrink-0 border-r bg-muted/30 md:flex md:flex-col">
      <div className="p-4">
        <Button asChild className="w-full">
          <Link href={skillId ? `/chat?skillId=${skillId}` : "/chat"}>
            New Chat
          </Link>
        </Button>
      </div>
      <Separator />
      <ScrollArea className="flex-1">
        <div className="p-2">
          {groups.length === 0 && (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              No conversations yet
            </p>
          )}
          {groups.map((group) => (
            <div key={group.label} className="mb-4">
              <p className="px-2 py-1 text-xs font-medium text-muted-foreground">
                {group.label}
              </p>
              {group.items.map((conv) => (
                <Link
                  key={conv.id}
                  href={`/chat/${conv.id}`}
                  className={cn(
                    "block rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-accent",
                    pathname === `/chat/${conv.id}`
                      ? "bg-accent font-medium"
                      : "text-muted-foreground"
                  )}
                >
                  <p className="truncate">
                    {conv.title || "Untitled"}
                  </p>
                  <p className="truncate text-xs opacity-60">
                    {conv.skillName}
                  </p>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </ScrollArea>
    </aside>
  );
}
