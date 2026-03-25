type ChatDraftIdentity = {
  patch: {
    identity?: string;
    focusAreas?: string[];
  };
};

type ChatDraftTask = {
  operation?: "create" | "update";
  taskType?: string;
  goal: string;
  schedule: string | null;
  targetAudience: string[];
  deliveryChannel: string;
  contentScope?: string[];
  toolRequirements?: string[];
  missingFields?: string[];
  readyToExecute?: boolean;
};

type ChatResult = {
  truthState?: {
    state: string;
    reason: string;
  };
  run?: {
    resultSummary?: string | null;
    resultPayload?: Record<string, unknown> | null;
  };
  identityDraft?: ChatDraftIdentity | null;
  taskDraft?: ChatDraftTask | null;
};

export type DigitalEmployeeChatFeedback = {
  title: string;
  description: string;
  sections: Array<{
    label: string;
    value: string;
  }>;
};

function formatAudience(audience: string[]) {
  return audience.map((item) => (item === "boss" ? "老板" : item)).join("、");
}

function formatToolRequirements(toolRequirements: string[] | undefined) {
  if (!toolRequirements?.length) {
    return null;
  }

  return toolRequirements
    .map((toolKey) => findDigitalEmployeeToolDefinition(toolKey)?.purpose ?? toolKey)
    .join("、");
}

export function buildDigitalEmployeeChatFeedback(
  result: ChatResult
): DigitalEmployeeChatFeedback {
  if (result.taskDraft) {
    const isUpdate =
      result.taskDraft.operation === "update" ||
      result.run?.resultPayload?.operation === "update";
    const needsMoreInfo =
      result.truthState?.state === "未完成" &&
      result.taskDraft.readyToExecute === false;
    const updateNeedsResolution =
      isUpdate &&
      result.truthState?.state === "未完成" &&
      result.run?.resultPayload?.conflictType === "task_update_unresolved";
    const existingTasks =
      Array.isArray(result.run?.resultPayload?.existingTasks) &&
      result.run?.resultPayload?.conflictType === "similar_task"
        ? (result.run.resultPayload.existingTasks as Array<Record<string, unknown>>)
        : [];

    if (existingTasks.length > 0) {
      const firstTask = existingTasks[0];
      return {
        title: "发现相似长期任务",
        description:
          result.run?.resultSummary ??
          result.truthState?.reason ??
          "已检测到相似长期任务，暂未重复创建。",
        sections: [
          {
            label: "当前请求",
            value: result.taskDraft.goal,
          },
          typeof firstTask?.goal === "string"
            ? {
                label: "相似任务",
                value: firstTask.goal,
              }
            : null,
          typeof firstTask?.status === "string"
            ? {
                label: "任务状态",
                value: firstTask.status,
              }
            : null,
        ].filter((item): item is { label: string; value: string } => Boolean(item)),
      };
    }

    if (isUpdate) {
      if (needsMoreInfo) {
        return {
          title: "长期任务更新草稿待补充",
          description:
            result.run?.resultSummary ??
            result.truthState?.reason ??
            "当前仅生成了长期任务更新草稿，补齐关键信息后才能真正执行修改。",
          sections: [
            {
              label: "任务目标",
              value: result.taskDraft.goal,
            },
            {
              label: "拟调整调度",
              value: result.taskDraft.schedule ?? "待补充",
            },
            result.taskDraft.missingFields?.length
              ? {
                  label: "缺失信息",
                  value: result.taskDraft.missingFields.join("、"),
                }
              : null,
          ].filter((item): item is { label: string; value: string } => Boolean(item)),
        };
      }

      if (updateNeedsResolution) {
        return {
          title: "长期任务更新待确认",
          description:
            result.run?.resultSummary ??
            result.truthState?.reason ??
            "系统暂未找到明确的长期任务更新目标。",
          sections: [
            {
              label: "任务目标",
              value: result.taskDraft.goal,
            },
            {
              label: "拟调整调度",
              value: result.taskDraft.schedule ?? "待补充",
            },
          ],
        };
      }

      return {
        title: "长期任务已更新",
        description:
          result.run?.resultSummary ?? result.truthState?.reason ?? "系统已更新长期任务。",
        sections: [
          {
            label: "任务目标",
            value: result.taskDraft.goal,
          },
          {
            label: "新调度",
            value: result.taskDraft.schedule ?? "待补充",
          },
        ],
      };
    }

    if (needsMoreInfo) {
      return {
        title: "长期任务草稿待补充",
        description:
          result.run?.resultSummary ??
          result.truthState?.reason ??
          "当前仅生成了长期任务草稿，补齐关键信息后才能真正创建。",
        sections: [
          {
            label: "任务目标",
            value: result.taskDraft.goal,
          },
          {
            label: "调度",
            value: result.taskDraft.schedule ?? "待补充",
          },
          {
            label: "发送对象",
            value: formatAudience(result.taskDraft.targetAudience),
          },
          {
            label: "发送渠道",
            value: result.taskDraft.deliveryChannel,
          },
          formatToolRequirements(result.taskDraft.toolRequirements)
            ? {
                label: "工具需求",
                value: formatToolRequirements(result.taskDraft.toolRequirements) ?? "",
              }
            : null,
          result.taskDraft.missingFields?.length
            ? {
                label: "缺失信息",
                value: result.taskDraft.missingFields.join("、"),
              }
            : null,
        ].filter((item): item is { label: string; value: string } => Boolean(item)),
      };
    }

    return {
      title: "长期任务已创建",
      description:
        result.run?.resultSummary ?? result.truthState?.reason ?? "系统已创建长期任务。",
      sections: [
        {
          label: "任务目标",
          value: result.taskDraft.goal,
        },
        {
          label: "调度",
          value: result.taskDraft.schedule ?? "待补充",
        },
        {
          label: "发送对象",
          value: formatAudience(result.taskDraft.targetAudience),
        },
        {
          label: "发送渠道",
          value: result.taskDraft.deliveryChannel,
        },
        formatToolRequirements(result.taskDraft.toolRequirements)
          ? {
              label: "工具需求",
              value: formatToolRequirements(result.taskDraft.toolRequirements) ?? "",
            }
          : null,
      ].filter((item): item is { label: string; value: string } => Boolean(item)),
    };
  }

  if (result.identityDraft) {
    const sections = [];

    if (result.identityDraft.patch.identity) {
      sections.push({
        label: "身份",
        value: result.identityDraft.patch.identity,
      });
    }

    if (result.identityDraft.patch.focusAreas?.length) {
      sections.push({
        label: "关注重点",
        value: result.identityDraft.patch.focusAreas.join("、"),
      });
    }

    return {
      title: "设定已更新",
      description:
        result.run?.resultSummary ?? result.truthState?.reason ?? "系统已更新数字员工设定。",
      sections,
    };
  }

  return {
    title: "本次处理结果",
    description:
      result.truthState?.reason ??
      result.run?.resultSummary ??
      "系统已完成本次请求处理。",
    sections: [],
  };
}
import { findDigitalEmployeeToolDefinition } from "@/lib/digital-employees/tools/registry";
