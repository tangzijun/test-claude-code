import { describe, expect, it } from "bun:test";
import { buildDigitalEmployeeChatFeedback } from "@/components/digital-employees/chat-result";

describe("digital employee chat result feedback", () => {
  it("builds task creation feedback when a task draft is returned", () => {
    const feedback = buildDigitalEmployeeChatFeedback({
      truthState: {
        state: "已创建",
        reason: "系统已创建任务。",
      },
      run: {
        resultSummary: "长期任务已创建",
      },
      taskDraft: {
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
      },
    });

    expect(feedback.title).toBe("长期任务已创建");
    expect(feedback.sections.some((section) => section.label === "调度")).toBe(true);
    expect(feedback.sections.some((section) => section.label === "发送对象")).toBe(true);
    expect(feedback.sections).toContainEqual({
      label: "工具需求",
      value: "发送邮件",
    });
    expect(feedback.description).not.toContain("已发送");
  });


  it("shows draft-needed feedback when task creation is blocked by missing fields", () => {
    const feedback = buildDigitalEmployeeChatFeedback({
      truthState: {
        state: "未完成",
        reason: "长期任务草稿尚未满足执行条件",
      },
      run: {
        resultSummary: "长期任务草稿尚未满足执行条件",
        resultPayload: {
          operation: "create",
        },
      },
      taskDraft: {
        operation: "create",
        taskType: "scheduled_report",
        goal: "每天晚上12点给老板发送团队洞察报告",
        schedule: "0 0 * * *",
        targetAudience: ["老板"],
        deliveryChannel: "email",
        contentScope: ["团队洞察报告"],
        toolRequirements: ["email.send"],
        missingFields: ["老板的邮箱地址", "团队洞察报告的数据来源或生成方式"],
        readyToExecute: false,
      },
    });

    expect(feedback.title).toBe("长期任务草稿待补充");
    expect(feedback.sections).toContainEqual({
      label: "缺失信息",
      value: "老板的邮箱地址、团队洞察报告的数据来源或生成方式",
    });
  });

  it("builds persona update feedback when an identity draft is returned", () => {
    const feedback = buildDigitalEmployeeChatFeedback({
      truthState: {
        state: "已创建",
        reason: "系统已更新设定。",
      },
      run: {
        resultSummary: "数字员工设定已更新",
      },
      identityDraft: {
        patch: {
          identity: "组织运营观察员",
          focusAreas: ["组织趋势"],
        },
        missingFields: [],
        readyToExecute: true,
      },
    });

    expect(feedback.title).toBe("设定已更新");
    expect(feedback.sections).toEqual([
      {
        label: "身份",
        value: "组织运营观察员",
      },
      {
        label: "关注重点",
        value: "组织趋势",
      },
    ]);
  });

  it("falls back to truth reason when no draft-specific feedback exists", () => {
    const feedback = buildDigitalEmployeeChatFeedback({
      truthState: {
        state: "已理解",
        reason: "当前请求无需执行结构化动作。",
      },
      run: {
        resultSummary: "当前请求无需执行结构化动作",
      },
    });

    expect(feedback.title).toBe("本次处理结果");
    expect(feedback.sections).toHaveLength(0);
    expect(feedback.description).toContain("无需执行结构化动作");
  });

  it("shows similar-task feedback when task creation is blocked by an existing task", () => {
    const feedback = buildDigitalEmployeeChatFeedback({
      truthState: {
        state: "未完成",
        reason: "已存在相似长期任务，暂未重复创建。",
      },
      run: {
        resultSummary: "已存在相似长期任务，暂未重复创建。",
        resultPayload: {
          conflictType: "similar_task",
          existingTasks: [
            {
              id: "task_1",
              goal: "每天晚上12点给老板发团队洞察报告（已存在）",
              status: "active",
            },
          ],
        },
      },
      taskDraft: {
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
      },
    });

    expect(feedback.title).toBe("发现相似长期任务");
    expect(feedback.sections.some((section) => section.label === "相似任务")).toBe(true);
  });



  it("shows update draft-needed feedback when task update is missing required fields", () => {
    const feedback = buildDigitalEmployeeChatFeedback({
      truthState: {
        state: "未完成",
        reason: "长期任务草稿尚未满足执行条件",
      },
      run: {
        resultSummary: "长期任务草稿尚未满足执行条件",
        resultPayload: {
          operation: "update",
        },
      },
      taskDraft: {
        operation: "update",
        taskType: "scheduled_report",
        goal: "将每天11点执行的任务改为每天10点执行",
        schedule: "0 10 * * *",
        targetAudience: [],
        deliveryChannel: "unknown",
        contentScope: [],
        toolRequirements: [],
        missingFields: ["task_id"],
        readyToExecute: false,
      },
    });

    expect(feedback.title).toBe("长期任务更新草稿待补充");
    expect(feedback.sections).toContainEqual({
      label: "缺失信息",
      value: "task_id",
    });
  });

  it("shows update-needed feedback when task update is unresolved", () => {
    const feedback = buildDigitalEmployeeChatFeedback({
      truthState: {
        state: "未完成",
        reason: "未找到可更新的长期任务，暂未执行修改。",
      },
      run: {
        resultSummary: "未找到可更新的长期任务，暂未执行修改。",
        resultPayload: {
          conflictType: "task_update_unresolved",
          operation: "update",
        },
      },
      taskDraft: {
        operation: "update",
        taskType: "scheduled_report",
        goal: "将原定每天11:00执行的任务改为每天10:00执行",
        schedule: "0 10 * * *",
        targetAudience: [],
        deliveryChannel: "unknown",
        contentScope: ["org_summary"],
        toolRequirements: [],
        missingFields: [],
        readyToExecute: true,
      },
    });

    expect(feedback.title).toBe("长期任务更新待确认");
    expect(feedback.description).toContain("未找到可更新的长期任务");
    expect(feedback.sections).toContainEqual({
      label: "拟调整调度",
      value: "0 10 * * *",
    });
  });

  it("shows task update feedback when an existing task is rescheduled", () => {
    const feedback = buildDigitalEmployeeChatFeedback({
      truthState: {
        state: "已创建",
        reason: "系统已更新长期任务。",
      },
      run: {
        resultSummary: "长期任务已更新",
        resultPayload: {
          operation: "update",
          taskId: "task_1",
        },
      },
      taskDraft: {
        operation: "update",
        taskType: "scheduled_insight_report",
        goal: "把那个每天12点的任务改成11点",
        schedule: "daily@11:00",
        targetAudience: [],
        deliveryChannel: "unknown",
        contentScope: ["org_summary"],
        toolRequirements: [],
        missingFields: [],
        readyToExecute: true,
      },
    });

    expect(feedback.title).toBe("长期任务已更新");
    expect(feedback.sections).toContainEqual({
      label: "新调度",
      value: "daily@11:00",
    });
  });
});
