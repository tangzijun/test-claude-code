import { afterEach, describe, expect, it, mock } from "bun:test";

const schema = {
  skills: Symbol("skills"),
  skillDocuments: Symbol("skillDocuments"),
  conversations: Symbol("conversations"),
  messages: Symbol("messages"),
  conversationInputSnapshots: Symbol("conversationInputSnapshots"),
  mcpServers: Symbol("mcpServers"),
  chatAttachments: Symbol("chatAttachments"),
};

type InsertCall = {
  table: symbol;
  value: Record<string, unknown>;
};

function createDbMock({
  selectResults,
  insertCalls,
}: {
  selectResults: unknown[];
  insertCalls: InsertCall[];
}) {
  return {
    select() {
      return {
        from() {
          return {
            where() {
              const result = Promise.resolve(selectResults.shift() ?? []);
              return {
                then(resolve: (value: unknown) => unknown) {
                  return result.then(resolve);
                },
                orderBy() {
                  return result;
                },
              };
            },
          };
        },
      };
    },
    insert(table: symbol) {
      return {
        values(value: Record<string, unknown>) {
          insertCalls.push({ table, value });

          if (table === schema.messages) {
            return {
              $returningId() {
                return Promise.resolve([{ id: "user-message-1" }]);
              },
            };
          }

          return Promise.resolve();
        },
      };
    },
    update() {
      return {
        set() {
          return {
            where() {
              return Promise.resolve();
            },
          };
        },
      };
    },
  };
}

function installBaseMocks({
  selectResults,
  insertCalls,
  streamCalls,
  getOrgForUser = async () => null,
  checkBalance = async () => ({ allowed: true }),
}: {
  selectResults: unknown[];
  insertCalls: InsertCall[];
  streamCalls?: Array<Record<string, unknown>>;
  getOrgForUser?: (userId: string) => Promise<string | null>;
  checkBalance?: (orgId: string) => Promise<{ allowed: boolean }>;
}) {
  mock.module("@/lib/auth-server", () => ({
    getUser: async () => ({ id: "user-1" }),
  }));
  mock.module("@/lib/billing/service", () => ({
    getOrgForUser,
    checkBalance,
  }));
  mock.module("@/lib/skills/prompt-builder", () => ({
    buildSystemPrompt: () => "skill prompt",
  }));
  mock.module("@/lib/ai/built-in-tools", () => ({
    builtInTools: {},
  }));
  mock.module("@/lib/chat/message-sanitizer", () => ({
    sanitizeUiMessages: (messages: unknown) => messages,
  }));
  mock.module("@/lib/ai/usage-logger", () => ({
    logGatewayUsage: async () => undefined,
  }));
  mock.module("@/lib/db/schema", () => schema);
  mock.module("@/lib/db", () => ({
    db: createDbMock({ selectResults, insertCalls }),
  }));
  mock.module("@ai-sdk/mcp", () => ({
    createMCPClient: async () => ({
      tools: async () => ({}),
      close: async () => undefined,
    }),
  }));
  mock.module("@ai-sdk/gateway", () => ({
    gateway: (model: string) => model,
  }));
  mock.module("ai", () => ({
    convertToModelMessages: async (messages: unknown) => messages,
    stepCountIs: () => undefined,
    streamText: (args: Record<string, unknown>) => {
      streamCalls?.push(args);
      return {
      toUIMessageStreamResponse() {
        return new Response("ok");
      },
    };
    },
  }));
}

describe("POST /api/chat", () => {
  const RealDate = Date;

  afterEach(() => {
    globalThis.Date = RealDate;
    mock.restore();
  });

  it("rejects attachment ids that are already linked to another message", async () => {
    const insertCalls: InsertCall[] = [];
    installBaseMocks({
      selectResults: [
        [{ id: "conv-1", userId: "user-1", agentId: null, title: null, model: null }],
        [
          {
            id: "att-1",
            fileName: "report.png",
            mediaType: "image/png",
            ossUrl: "https://oss.example.com/report.png",
            textUrl: "https://oss.example.com/report.txt",
            conversationId: "conv-1",
            messageId: "old-message",
          },
        ],
      ],
      insertCalls,
    });

    const { POST } = await import("@/app/api/chat/route");

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "conv-1",
          messages: [{ id: "u1", role: "user", parts: [{ type: "text", text: "继续" }] }],
          attachmentIds: ["att-1"],
        }),
      })
    );

    expect(response.status).toBe(400);
    expect(insertCalls).toHaveLength(0);
  });

  it("rejects attachment ids that belong to a different conversation", async () => {
    const insertCalls: InsertCall[] = [];
    installBaseMocks({
      selectResults: [
        [{ id: "conv-1", userId: "user-1", agentId: null, title: null, model: null }],
        [
          {
            id: "att-1",
            fileName: "report.png",
            mediaType: "image/png",
            ossUrl: "https://oss.example.com/report.png",
            textUrl: "https://oss.example.com/report.txt",
            conversationId: "conv-2",
            messageId: null,
          },
        ],
      ],
      insertCalls,
    });

    const { POST } = await import("@/app/api/chat/route");

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "conv-1",
          messages: [{ id: "u1", role: "user", parts: [{ type: "text", text: "继续" }] }],
          attachmentIds: ["att-1"],
        }),
      })
    );

    expect(response.status).toBe(400);
    expect(insertCalls).toHaveLength(0);
  });

  it("persists system prompt time in Asia/Shanghai", async () => {
    const insertCalls: InsertCall[] = [];
    class MockDate extends RealDate {
      constructor(value?: string | number | Date) {
        super(value ?? "2026-03-25T08:35:00.000Z");
      }

      static now() {
        return new RealDate("2026-03-25T08:35:00.000Z").valueOf();
      }
    }
    globalThis.Date = MockDate as DateConstructor;

    installBaseMocks({
      selectResults: [
        [{ id: "conv-1", userId: "user-1", agentId: null, title: null, model: null }],
        [],
      ],
      insertCalls,
    });

    const { POST } = await import("@/app/api/chat/route");

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "conv-1",
          messages: [{ id: "u1", role: "user", parts: [{ type: "text", text: "继续" }] }],
        }),
      })
    );

    expect(response.status).toBe(200);

    const snapshotInsert = insertCalls.find(
      (call) => call.table === schema.conversationInputSnapshots
    );
    expect(snapshotInsert?.value.systemPrompt).toContain(
      "当前时间: 2026年3月25日 星期三 16:35"
    );
  });

  it("hydrates prior user-message attachments into later turns", async () => {
    const insertCalls: InsertCall[] = [];
    const streamCalls: Array<Record<string, unknown>> = [];
    const fetchMock = mock(async () => new Response("日报OCR正文"));
    globalThis.fetch = fetchMock as typeof fetch;

    installBaseMocks({
      selectResults: [
        [{ id: "conv-1", userId: "user-1", agentId: null, title: null, model: null }],
        [
          {
            id: "db-msg-1",
            role: "user",
          },
        ],
        [
          {
            id: "att-1",
            messageId: "db-msg-1",
            fileName: "report.png",
            mediaType: "image/png",
            ossUrl: "https://oss.example.com/report.png",
            textUrl: "https://oss.example.com/report.txt",
            conversationId: "conv-1",
          },
        ],
        [],
      ],
      insertCalls,
      streamCalls,
    });

    const { POST } = await import("@/app/api/chat/route");

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "conv-1",
          messages: [
            {
              id: "client-msg-1",
              role: "user",
              parts: [{ type: "text", text: "[文件] report.png" }],
            },
            {
              id: "msg-2",
              role: "assistant",
              parts: [{ type: "text", text: "请确认日期问题" }],
            },
            {
              id: "client-msg-3",
              role: "user",
              parts: [{ type: "text", text: "确认为笔误，且不要列入T4" }],
            },
          ],
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(streamCalls[0]?.messages ?? [])).toContain("日报OCR正文");
  });

  it("checks balance against the conversation org instead of the user default org", async () => {
    const insertCalls: InsertCall[] = [];
    const checkedOrgIds: string[] = [];

    installBaseMocks({
      selectResults: [
        [{ id: "conv-1", userId: "user-1", orgId: "org-conv", agentId: "agent-1", title: null, model: null }],
        [{ id: "agent-1", orgId: "org-conv", userId: "user-2", model: "anthropic/claude-haiku-4-5", systemPrompt: "" }],
        [],
      ],
      insertCalls,
      getOrgForUser: async () => "org-user-default",
      checkBalance: async (orgId: string) => {
        checkedOrgIds.push(orgId);
        return { allowed: true };
      },
    });

    const { POST } = await import("@/app/api/chat/route");

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "conv-1",
          messages: [{ id: "u1", role: "user", parts: [{ type: "text", text: "继续" }] }],
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(checkedOrgIds).toEqual(["org-conv"]);
  });

  it("loads the current agent strictly from conversation.agentId", async () => {
    const insertCalls: InsertCall[] = [];
    const streamCalls: Array<Record<string, unknown>> = [];

    installBaseMocks({
      selectResults: [
        [{ id: "conv-1", userId: "user-1", orgId: "org-1", agentId: "agent-1", title: null, model: null }],
        [{ id: "agent-1", orgId: "org-1", userId: "user-2", model: "anthropic/claude-haiku-4-5", systemPrompt: "" }],
        [],
      ],
      insertCalls,
      streamCalls,
    });

    const { POST } = await import("@/app/api/chat/route");

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: "conv-1",
          messages: [{ id: "u1", role: "user", parts: [{ type: "text", text: "继续" }] }],
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(streamCalls).toHaveLength(1);
  });
});
