import { afterEach, describe, expect, it, mock } from "bun:test";
import { createDigitalEmployeeError } from "@/lib/digital-employees/errors";

let currentUser: { id: string } | null = { id: "user_1" };
let nextChatError: string | null = null;
let nextChatFailure: unknown = null;
let nextChatResult: Record<string, unknown> = {
  truthState: "已创建",
  message: "已创建长期任务",
  chatMessages: [
    {
      id: "user_persisted_1",
      type: "user",
      content: "每天晚上12点给老板发团队洞察报告",
    },
    {
      id: "assistant_persisted_1",
      type: "assistant",
      title: "我已理解你的请求",
      content: "当前请求无需执行结构化动作",
    },
  ],
};

const getUser = mock(async () => currentUser);
const canCreateDigitalEmployee = mock(async () => ({ allowed: true }));
const createDigitalEmployee = mock(async () => "employee_1");
const createDigitalEmployeeTask = mock(async () => "task_1");
const executeAndPersistDigitalEmployeeChat = mock(async () => {
  if (nextChatFailure) {
    throw nextChatFailure;
  }

  if (nextChatError) {
    throw new Error(nextChatError);
  }

  return nextChatResult;
});
const executeDueDigitalEmployeeTasks = mock(async () => []);
const getDigitalEmployeeDetail = mock(async () => null);
const invalidateDigitalEmployeeMemory = mock(async () => null);
const listDigitalEmployeeMemories = mock(async () => null);
const listDigitalEmployeeRuns = mock(async () => null);
const listDigitalEmployeeTasks = mock(async () => null);
const listVisibleDigitalEmployees = mock(async () => []);
const reactivateDigitalEmployeeMemory = mock(async () => null);
const runDigitalEmployeeTaskNow = mock(async () => null);
const updateDigitalEmployeeDetail = mock(async () => null);
const updateDigitalEmployeeTaskSchedule = mock(async () => null);
const updateDigitalEmployeeTaskStatus = mock(async () => null);
const streamDigitalEmployeeAssistantText = mock(async function* () {
  yield "已流式生成";
  yield "回复正文";
});
const where = mock(async () => undefined);
const set = mock(() => ({ where }));
const update = mock(() => ({ set }));
const db = { update };

mock.module("@/lib/auth-server", () => ({
  getUser,
}));

mock.module("@/lib/db", () => ({
  db,
}));

mock.module("@/lib/db/schema", () => ({
  digitalEmployeeChatMessages: {
    id: "id",
  },
}));

mock.module("@/lib/digital-employees/service", () => ({
  canCreateDigitalEmployee,
  createDigitalEmployee,
  createDigitalEmployeeTask,
  executeAndPersistDigitalEmployeeChat,
  executeDueDigitalEmployeeTasks,
  getDigitalEmployeeDetail,
  invalidateDigitalEmployeeMemory,
  listDigitalEmployeeMemories,
  listDigitalEmployeeRuns,
  listDigitalEmployeeTasks,
  listVisibleDigitalEmployees,
  reactivateDigitalEmployeeMemory,
  runDigitalEmployeeTaskNow,
  updateDigitalEmployeeDetail,
  updateDigitalEmployeeTaskSchedule,
  updateDigitalEmployeeTaskStatus,
}));

mock.module("@/lib/digital-employees/chat-stream", () => ({
  streamDigitalEmployeeAssistantText,
}));

const routeModulePromise = import("./route");

describe("digital employee chat route", () => {
  afterEach(() => {
    currentUser = { id: "user_1" };
    nextChatError = null;
    nextChatFailure = null;
    nextChatResult = {
      truthState: "已创建",
      message: "已创建长期任务",
      chatMessages: [
        {
          id: "user_persisted_1",
          type: "user",
          content: "每天晚上12点给老板发团队洞察报告",
        },
        {
          id: "assistant_persisted_1",
          type: "assistant",
          title: "我已理解你的请求",
          content: "当前请求无需执行结构化动作",
        },
      ],
    };
    getUser.mockClear();
    executeAndPersistDigitalEmployeeChat.mockClear();
    streamDigitalEmployeeAssistantText.mockClear();
    update.mockClear();
    set.mockClear();
    where.mockClear();
  });

  it("returns unauthorized when no user session exists", async () => {
    currentUser = null;
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: JSON.stringify({ message: "你好" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Unauthorized",
    });
  });

  it("returns bad request when the message is missing", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: JSON.stringify({ message: "   " }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "message is required",
    });
  });

  it("returns bad request when the chat body is invalid JSON", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: "{",
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "message is required",
    });
    expect(executeAndPersistDigitalEmployeeChat).toHaveBeenCalledTimes(0);
  });

  it("returns the persisted chat result when execution succeeds", async () => {
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: JSON.stringify({ message: "每天晚上12点给老板发团队洞察报告" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    const body = await response.text();
    const events = body
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events.map((event) => event.type)).toEqual([
      "process",
      "assistant_delta",
      "assistant_delta",
      "process",
      "done",
    ]);
    expect(events[3].payload.title).toBe("已识别为普通对话请求");
    expect(events[3].payload).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        type: "process",
        badge: "处理中",
        title: "已识别为普通对话请求",
        content: "我正在整理一条可直接发送给你的回复。",
      })
    );
    expect(events[1].payload).toEqual({
      messageId: "assistant_persisted_1",
      title: "我已理解你的请求",
      chunk: "已流式生成",
    });
    expect(events[2].payload.chunk).toBe("回复正文");
    expect(executeAndPersistDigitalEmployeeChat).toHaveBeenCalledTimes(1);
    expect(streamDigitalEmployeeAssistantText).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledWith({
      title: "我已理解你的请求",
      content: "已流式生成回复正文",
    });
    expect(where).toHaveBeenCalledTimes(1);
  });

  it("maps not found chat execution errors to 404", async () => {
    nextChatError = "Not found";
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: JSON.stringify({ message: "每天晚上12点给老板发团队洞察报告" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events.at(-1)).toEqual({
      type: "error",
      payload: {
        error: "Not found",
        runId: null,
      },
    });
  });

  it("maps admin permission errors to 403", async () => {
    nextChatError = "Digital employee admin permission required";
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: JSON.stringify({ message: "你的身份叫金镯子" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events.at(-1)).toEqual({
      type: "error",
      payload: {
        error: "Forbidden",
        runId: null,
      },
    });
  });

  it("maps typed admin permission errors to 403", async () => {
    nextChatFailure = createDigitalEmployeeError(
      "forbidden",
      "Digital employee admin permission required"
    );
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: JSON.stringify({ message: "你的身份叫金镯子" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events.at(-1)).toEqual({
      type: "error",
      payload: {
        error: "Forbidden",
        runId: null,
      },
    });
  });

  it("normalizes typed not found chat targets to Not found", async () => {
    nextChatFailure = createDigitalEmployeeError(
      "not_found",
      "Digital employee chat target not found"
    );
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: JSON.stringify({ message: "分析一下最近销售波动" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events.at(-1)).toEqual({
      type: "error",
      payload: {
        error: "Not found",
        runId: null,
      },
    });
  });

  it("preserves typed runtime execution failures as 500 responses", async () => {
    nextChatFailure = createDigitalEmployeeError(
      "runtime_execution_failed",
      "llm gateway unavailable",
      {
        runId: "run_failed_1",
      }
    );
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: JSON.stringify({ message: "分析一下最近销售波动" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events.at(-1)).toEqual({
      type: "error",
      payload: {
        error: "llm gateway unavailable",
        runId: "run_failed_1",
      },
    });
  });

  it("returns a server error when chat execution fails unexpectedly", async () => {
    nextChatError = "llm gateway unavailable";
    const { POST } = await routeModulePromise;

    const response = await POST(
      new Request("http://localhost/api/digital-employees/employee_1/chat", {
        method: "POST",
        body: JSON.stringify({ message: "每天晚上12点给老板发团队洞察报告" }),
      }),
      {
        params: Promise.resolve({ id: "employee_1" }),
      }
    );

    expect(response.status).toBe(200);
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events.at(-1)).toEqual({
      type: "error",
      payload: {
        error: "llm gateway unavailable",
        runId: null,
      },
    });
  });
});
