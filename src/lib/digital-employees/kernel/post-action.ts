import {
  PostActionReasoningResultSchema,
  type PostActionReasoningResult,
} from "@/lib/digital-employees/os-protocols";

export async function postActionReason(input: {
  truthState: "已理解" | "已生成草稿" | "已创建" | "已执行" | "未完成";
  reason: string;
  shouldWriteMemory?: boolean;
}): Promise<PostActionReasoningResult> {
  return PostActionReasoningResultSchema.parse({
    truthStateRecommendation: {
      state: input.truthState,
      reason: input.reason,
    },
    memoryWriteRecommendation: input.shouldWriteMemory
      ? {
          shouldWrite: true,
          memoryType: "observation",
          summary: input.reason,
          rationale: "该结果会影响后续数字员工行为",
        }
      : null,
  });
}
