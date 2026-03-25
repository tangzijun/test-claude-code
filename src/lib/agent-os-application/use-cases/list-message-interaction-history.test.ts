import { describe, expect, it, mock } from "bun:test";
import { listMessageInteractionHistory } from "@/lib/agent-os-application/use-cases/list-message-interaction-history";

describe("agent-os-application listMessageInteractionHistory", () => {
  it("delegates to the message query port and returns the messages", async () => {
    const deps = {
      messageQuery: {
        listMessages: mock(async () => [
          {
            role: "user" as const,
            content: "hello",
            messageType: "text",
            createdAt: "2026-03-25T00:00:00.000Z",
          },
        ]),
      },
    };

    const result = await listMessageInteractionHistory(
      {
        agentId: "agent_1",
        currentContactId: "contact_1",
      },
      deps
    );

    expect(deps.messageQuery.listMessages).toHaveBeenCalledTimes(1);
    expect(deps.messageQuery.listMessages).toHaveBeenCalledWith({
      agentId: "agent_1",
      currentContactId: "contact_1",
    });
    expect(result).toEqual({
      messages: [
        {
          role: "user",
          content: "hello",
          messageType: "text",
          createdAt: "2026-03-25T00:00:00.000Z",
        },
      ],
    });
  });
});
