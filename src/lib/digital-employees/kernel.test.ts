import { describe, expect, it } from "bun:test";
import { buildDigitalEmployeeSystemPrompt } from "@/lib/digital-employees/os-prompts/build-system-prompt";
import {
  IdentityUpdateDraftSchema,
  IntentDecisionSchema,
  KernelDecisionEnvelopeSchema,
  TaskDelegationDraftSchema,
} from "@/lib/digital-employees/os-protocols";
import {
  assembleKernelDecisionEnvelope,
  decideIntent,
  draftIdentityUpdate,
  draftTaskDelegation,
} from "@/lib/digital-employees/kernel";
import type { KernelInput } from "@/lib/digital-employees/os-types";

const baseInput: KernelInput = {
  persona: {
    id: "persona_1",
    employeeId: "employee_1",
    name: "洞察助理",
    identity: "销售管理助理",
    responsibilities: ["持续观察销售团队状态", "按要求生成洞察"],
    focusAreas: ["团队执行质量", "风险追踪"],
    communicationStyle: {
      tone: "direct",
      verbosity: "concise",
    },
    adminRules: {
      summary: "管理员可修改身份、职责、任务",
    },
    enabledTools: ["report.query", "task.create", "email.send"],
    memoryPreferences: {
      retain: ["组织观察", "稳定偏好"],
    },
  },
  user: {
    userId: "user_1",
    displayName: "管理员",
    relationshipToEmployee: "admin",
    permissions: ["persona_manage", "task_manage", "use"],
  },
  tools: [
    {
      name: "task.create",
      purpose: "创建或更新长期任务",
      riskLevel: "medium",
      mode: "draft_then_execute",
      whenToUse: "当管理员明确要求增加或修改长期任务时使用",
      doNotClaim: "在系统确认落库前，不要声称任务已创建",
    },
    {
      name: "email.send",
      purpose: "发送邮件",
      riskLevel: "high",
      mode: "draft_then_execute",
      whenToUse: "当收件人、内容和权限满足时使用",
      doNotClaim: "在系统确认发送成功前，不要声称邮件已发出",
    },
  ],
  memory: {
    summaries: [
      "老板通常更关注高风险员工和团队趋势。",
      "该数字员工当前负责销售团队分析。",
    ],
  },
  runtime: {
    currentGoal: "处理管理员对数字员工的管理请求",
    currentTaskSummary: null,
    conversationSummary: "管理员正在配置数字员工。",
    triggerType: "conversation",
  },
  message: {
    content: "每天晚上12点给老板发团队洞察报告",
    triggerType: "conversation",
  },
};

function buildIntentDecisionOverride(
  overrides: Partial<Parameters<typeof IntentDecisionSchema.parse>[0]> = {}
) {
  return IntentDecisionSchema.parse({
    intentType: "conversation",
    confidence: 0.9,
    requiresAdmin: false,
    requiresClarification: false,
    clarificationQuestion: null,
    needsTools: false,
    needsMemory: false,
    riskLevel: "low",
    proposedAction: "answer_directly",
    ...overrides,
  });
}

describe("digital employee kernel foundation", () => {
  it("builds the system prompt with sections and injections in order", async () => {
    const prompt = await buildDigitalEmployeeSystemPrompt(baseInput);

    expect(prompt.indexOf("## Role")).toBeLessThan(prompt.indexOf("## Persona"));
    expect(prompt.indexOf("## Persona")).toBeLessThan(
      prompt.indexOf("## Current User")
    );
    expect(prompt).toContain("销售管理助理");
    expect(prompt).toContain("task.create");
    expect(prompt).toContain("管理员正在配置数字员工。");
  });

  it("parses an allowed intent decision", () => {
    const parsed = IntentDecisionSchema.parse({
      intentType: "task_create_or_update",
      confidence: 0.92,
      requiresAdmin: true,
      requiresClarification: false,
      clarificationQuestion: null,
      needsTools: true,
      needsMemory: true,
      riskLevel: "medium",
      proposedAction: "create_task",
    });

    expect(parsed.intentType).toBe("task_create_or_update");
    expect(parsed.requiresAdmin).toBe(true);
  });

  it("parses valid identity and task drafts", () => {
    const identityDraft = IdentityUpdateDraftSchema.parse({
      patch: {
        identity: "组织运营观察员",
        focusAreas: ["组织趋势"],
      },
      missingFields: [],
      readyToExecute: true,
    });
    const taskDraft = TaskDelegationDraftSchema.parse({
      operation: "create",
      taskType: "scheduled_insight_report",
      goal: "每天晚上12点给老板发团队洞察报告",
      schedule: "daily@00:00",
      targetAudience: ["boss"],
      deliveryChannel: "email",
      contentScope: ["org_summary"],
      toolRequirements: ["email.send"],
      missingFields: [],
      readyToExecute: true,
    });

    expect(identityDraft.readyToExecute).toBe(true);
    expect(taskDraft.deliveryChannel).toBe("email");
  });

  it("assembles a two-stage kernel decision envelope", () => {
    const envelope = assembleKernelDecisionEnvelope({
      intent: IntentDecisionSchema.parse({
        intentType: "identity_update",
        confidence: 0.88,
        requiresAdmin: true,
        requiresClarification: false,
        clarificationQuestion: null,
        needsTools: false,
        needsMemory: true,
        riskLevel: "medium",
        proposedAction: "draft_identity_update",
      }),
      draft: IdentityUpdateDraftSchema.parse({
        patch: {
          identity: "组织运营观察员",
        },
        missingFields: [],
        readyToExecute: true,
      }),
      truthState: {
        state: "已生成草稿",
        reason: "系统已生成设定修改草稿",
      },
      memoryWrite: null,
    });

    expect(KernelDecisionEnvelopeSchema.parse(envelope).intent.intentType).toBe(
      "identity_update"
    );
    expect(envelope.draft?.kind).toBe("identity_update");
  });

  it("supports deterministic staged kernel decisions for the foundation slice", async () => {
    const intent = await decideIntent(baseInput, {
      executor: async () =>
        buildIntentDecisionOverride({
          intentType: "task_create_or_update",
          requiresAdmin: true,
          needsTools: true,
          needsMemory: true,
          riskLevel: "medium",
          proposedAction: "draft_task_delegation",
        }),
    });
    const draft = await draftTaskDelegation(baseInput);
    const identityDraft = await draftIdentityUpdate({
      ...baseInput,
      message: {
        content: "你的身份改成组织运营观察员，关注团队趋势",
        triggerType: "conversation",
      },
    });

    expect(intent.intentType).toBe("task_create_or_update");
    expect(draft.operation).toBe("create");
    expect(draft.taskType).toBe("scheduled_insight_report");
    expect(draft.readyToExecute).toBe(true);
    expect(identityDraft.patch.identity).toBe("组织运营观察员");
  });

  it("drafts responsibility updates without producing an empty identity patch", async () => {
    const responsibilityDraft = await draftIdentityUpdate({
      ...baseInput,
      message: {
        content: "你的职责增加吃饭",
        triggerType: "conversation",
      },
    });

    expect(responsibilityDraft.readyToExecute).toBe(true);
    expect(responsibilityDraft.patch.responsibilities).toContain("吃饭");
  });

  it("prefers llm identity drafts when an executor is provided", async () => {
    const identityDraft = await draftIdentityUpdate(
      {
        ...baseInput,
        message: {
          content: "请把自己调整成组织氛围观察员，重点看员工关怀",
          triggerType: "conversation",
        },
      },
      {
        executor: async () =>
          IdentityUpdateDraftSchema.parse({
            patch: {
              identity: "组织氛围观察员",
              focusAreas: ["员工关怀"],
            },
            missingFields: [],
            readyToExecute: true,
          }),
      }
    );

    expect(identityDraft.patch.identity).toBe("组织氛围观察员");
    expect(identityDraft.patch.focusAreas).toEqual(["员工关怀"]);
  });

  it("treats colloquial identity naming as an identity update", async () => {
    const intent = await decideIntent({
      ...baseInput,
      message: {
        content: "你的身份叫金镯子",
        triggerType: "conversation",
      },
    }, {
      executor: async () =>
        buildIntentDecisionOverride({
          intentType: "identity_update",
          requiresAdmin: true,
          needsMemory: true,
          riskLevel: "medium",
          proposedAction: "draft_identity_update",
        }),
    });

    const identityDraft = await draftIdentityUpdate({
      ...baseInput,
      message: {
        content: "你的身份叫金镯子",
        triggerType: "conversation",
      },
    });

    expect(intent.intentType).toBe("identity_update");
    expect(identityDraft.readyToExecute).toBe(true);
    expect(identityDraft.patch.identity).toBe("金镯子");
  });

  it("prefers llm intent decisions when an executor is provided", async () => {
    const intent = await decideIntent(
      {
        ...baseInput,
        message: {
          content: "之后请你主要负责员工关怀，顺便把你的名字气质再柔和一点",
          triggerType: "conversation",
        },
      },
      {
        executor: async () =>
          IntentDecisionSchema.parse({
            intentType: "identity_update",
            confidence: 0.97,
            requiresAdmin: true,
            requiresClarification: false,
            clarificationQuestion: null,
            needsTools: false,
            needsMemory: true,
            riskLevel: "medium",
            proposedAction: "draft_identity_update",
          }),
      }
    );

    expect(intent.intentType).toBe("identity_update");
    expect(intent.confidence).toBe(0.97);
  });

  it("treats task reschedule requests as task updates", async () => {
    const taskDraft = await draftTaskDelegation({
      ...baseInput,
      message: {
        content: "把那个每天12点的任务改成11点",
        triggerType: "conversation",
      },
    });

    expect(taskDraft.operation).toBe("update");
    expect(taskDraft.schedule).toBe("daily@11:00");
    expect(taskDraft.readyToExecute).toBe(true);
  });

  it("prefers llm task drafts when an executor is provided", async () => {
    const taskDraft = await draftTaskDelegation(baseInput, {
      executor: async () =>
        TaskDelegationDraftSchema.parse({
          operation: "create",
          taskType: "scheduled_insight_report",
          goal: "每周一早上9点给老板发送团队洞察",
          schedule: "weekly@09:00",
          targetAudience: ["boss"],
          deliveryChannel: "email",
          contentScope: ["org_summary"],
          toolRequirements: ["email.send"],
          missingFields: [],
          readyToExecute: true,
        }),
    });

    expect(taskDraft.schedule).toBe("weekly@09:00");
    expect(taskDraft.targetAudience).toEqual(["boss"]);
  });
});
