"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { AgentSidebar } from "./agent-sidebar";

type AgentInfo = {
  id: string;
  name: string;
  avatarId: string | null;
  jobTitle: string | null;
  description: string | null;
} | null;

function getConversationRouteContext(pathname: string): {
  orgId: string;
  conversationId: string;
} | null {
  const match = pathname.match(/^\/orgs\/([^/]+)\/conversations\/([^/]+)$/);
  if (!match) {
    return null;
  }

  return {
    orgId: match[1],
    conversationId: match[2],
  };
}

export function ChatRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const routeContext = useMemo(
    () => getConversationRouteContext(pathname),
    [pathname]
  );
  const [agent, setAgent] = useState<AgentInfo>(null);

  useEffect(() => {
    if (!routeContext) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(`/api/conversations/${routeContext.conversationId}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          if (!cancelled) setAgent(null);
          return;
        }
        const data = (await res.json()) as { skill: AgentInfo };
        if (!cancelled) {
          setAgent(data.skill ?? null);
        }
      } catch {
        if (!cancelled) setAgent(null);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [routeContext]);

  if (!routeContext) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-dvh overflow-hidden">
      <AgentSidebar agent={agent} orgId={routeContext.orgId} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
