import { z } from "zod";

export const IntentDecisionSchema = z.object({
  intentType: z.enum([
    "conversation",
    "analysis",
    "identity_update",
    "task_create_or_update",
    "immediate_action",
    "tool_request",
  ]),
  confidence: z.number().min(0).max(1),
  requiresAdmin: z.boolean(),
  requiresClarification: z.boolean(),
  clarificationQuestion: z.string().nullable(),
  needsTools: z.boolean(),
  needsMemory: z.boolean(),
  riskLevel: z.enum(["low", "medium", "high"]),
  proposedAction: z.string().nullable(),
});

export const IdentityUpdateDraftSchema = z.object({
  patch: z
    .object({
      identity: z.string().optional(),
      responsibilities: z.array(z.string()).optional(),
      focusAreas: z.array(z.string()).optional(),
      communicationStyle: z.record(z.string(), z.unknown()).optional(),
      adminRules: z.record(z.string(), z.unknown()).optional(),
    })
    .refine((value) => Object.keys(value).length > 0, {
      message: "identity patch cannot be empty",
    }),
  missingFields: z.array(z.string()),
  readyToExecute: z.boolean(),
});

export const TaskDelegationDraftSchema = z.object({
  operation: z.enum(["create", "update"]),
  taskType: z.string(),
  goal: z.string(),
  schedule: z.string().nullable(),
  targetAudience: z.array(z.string()),
  deliveryChannel: z.enum(["email", "dingtalk", "in_app", "unknown"]),
  contentScope: z.array(z.string()),
  toolRequirements: z.array(z.string()),
  missingFields: z.array(z.string()),
  readyToExecute: z.boolean(),
});

export const ToolActionDraftSchema = z.object({
  toolName: z.string(),
  goal: z.string(),
  arguments: z.record(z.string(), z.unknown()),
  missingFields: z.array(z.string()),
  readyToExecute: z.boolean(),
});

export const TruthStateRecommendationSchema = z.object({
  state: z.enum(["已理解", "已生成草稿", "已创建", "已执行", "未完成"]),
  reason: z.string(),
});

export const MemoryWriteRecommendationSchema = z.object({
  shouldWrite: z.boolean(),
  memoryType: z.string().nullable(),
  summary: z.string().nullable(),
  rationale: z.string().nullable(),
});

export const ActionDraftSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("identity_update"),
    value: IdentityUpdateDraftSchema,
  }),
  z.object({
    kind: z.literal("task_delegation"),
    value: TaskDelegationDraftSchema,
  }),
  z.object({
    kind: z.literal("tool_action"),
    value: ToolActionDraftSchema,
  }),
]);

export const KernelDecisionEnvelopeSchema = z.object({
  intent: IntentDecisionSchema,
  draft: ActionDraftSchema.nullable(),
  truthState: TruthStateRecommendationSchema,
  memoryWrite: MemoryWriteRecommendationSchema.nullable(),
});

export const PostActionReasoningResultSchema = z.object({
  truthStateRecommendation: TruthStateRecommendationSchema,
  memoryWriteRecommendation: MemoryWriteRecommendationSchema.nullable(),
});

export type IntentDecision = z.infer<typeof IntentDecisionSchema>;
export type IdentityUpdateDraft = z.infer<typeof IdentityUpdateDraftSchema>;
export type TaskDelegationDraft = z.infer<typeof TaskDelegationDraftSchema>;
export type ToolActionDraft = z.infer<typeof ToolActionDraftSchema>;
export type TruthStateRecommendation = z.infer<
  typeof TruthStateRecommendationSchema
>;
export type MemoryWriteRecommendation = z.infer<
  typeof MemoryWriteRecommendationSchema
>;
export type KernelDecisionEnvelope = z.infer<
  typeof KernelDecisionEnvelopeSchema
>;
export type PostActionReasoningResult = z.infer<
  typeof PostActionReasoningResultSchema
>;
