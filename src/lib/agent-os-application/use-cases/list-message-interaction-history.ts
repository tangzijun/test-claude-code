import type { MessageHistoryItem, MessageQueryPort } from "@/lib/agent-os-application/ports/message-query-port";

export type ListMessageInteractionHistoryInput = {
  agentId: string;
  currentContactId: string;
};

export type ListMessageInteractionHistoryResult = {
  messages: MessageHistoryItem[];
};

export type ListMessageInteractionHistoryDeps = {
  messageQuery: MessageQueryPort;
};

export async function listMessageInteractionHistory(
  input: ListMessageInteractionHistoryInput,
  deps: ListMessageInteractionHistoryDeps
): Promise<ListMessageInteractionHistoryResult> {
  const messages = await deps.messageQuery.listMessages({
    agentId: input.agentId,
    currentContactId: input.currentContactId,
  });

  return { messages };
}
