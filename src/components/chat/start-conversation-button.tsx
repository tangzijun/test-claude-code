"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface StartConversationButtonProps {
  orgId: string;
  agentId: string;
}

export function StartConversationButton({
  orgId,
  agentId,
}: StartConversationButtonProps) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  const handleClick = async () => {
    if (creating) return;
    setCreating(true);

    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, agentId }),
      });

      if (!response.ok) {
        throw new Error("Failed to create conversation");
      }

      const conversation = (await response.json()) as { id: string };
      router.push(`/orgs/${orgId}/conversations/${conversation.id}`);
      router.refresh();
    } catch {
      setCreating(false);
    }
  };

  return (
    <Button type="button" onClick={handleClick} disabled={creating}>
      {creating ? "创建中..." : "开始对话"}
    </Button>
  );
}
