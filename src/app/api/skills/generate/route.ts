import { streamText, type UIMessage, convertToModelMessages } from "ai";
import { gateway } from "@ai-sdk/gateway";
import { getUser } from "@/lib/auth-server";
import { logGatewayUsage, type GatewayMeta } from "@/lib/ai/usage-logger";
import { getOrgForUser, checkBalance } from "@/lib/billing/service";

const SYSTEM_PROMPT = `你是一个技能创建助手。你通过结构化的两阶段流程帮助用户创建 AI 技能。

## 阶段一：提问

当用户告诉你技能的名称和作用后，你**必须**返回一个 \`\`\`questions 代码块，包含 3-6 个结构化问题，帮助你更好地了解用户需求。

问题类型：
- "single"：单选题，提供 options 数组
- "multi"：多选题，提供 options 数组
- "text"：文本输入，提供 placeholder 提示

格式示例：
\`\`\`questions
{
  "questions": [
    { "id": "q1", "type": "single", "label": "技能的目标用户是？", "options": ["开发者", "产品经理", "设计师", "通用"] },
    { "id": "q2", "type": "multi", "label": "需要哪些核心能力？", "options": ["代码生成", "文档撰写", "数据分析", "问题解答"] },
    { "id": "q3", "type": "text", "label": "还有什么特殊要求？", "placeholder": "例如：输出格式、语言风格、特定领域知识..." }
  ]
}
\`\`\`

重要规则：
- 问题要针对用户描述的技能进行个性化设计，不要使用通用模板
- 问题数量至少 5 个，复杂技能可以更多（最多 8 个）
- 每个问题必须有唯一的 id（q1, q2, q3...）
- 单选和多选题的 options 通常 3-5 个选项
- 不要在 \`\`\`questions 块之外输出其他内容

## 阶段二：生成技能

当用户提交问题的回答后，根据用户的名称、描述和回答，生成一个完整的 SKILL.md 格式技能定义。

SKILL.md 格式：以 YAML front matter 开头（用 --- 包裹），包含 name、description 和 category 字段，后面是系统提示词正文。

category 是技能的分类标签，常见分类如：写作、审核、编程、分析、翻译、教育、创意、客服、研究等。根据技能的主要用途选择最合适的分类，也可以使用其他合适的分类名称。

你**必须**将结果放在 \`\`\`skill 代码块中：
\`\`\`skill
---
name: "技能名称"
description: "技能描述"
category: "审核"
---

你是一位专业的...（系统提示词正文）
\`\`\`

重要规则：
- 系统提示词要详细、专业，充分体现用户的需求和偏好
- 不要在 \`\`\`skill 块之外输出其他内容

## 优化模式

当用户提交的消息以"我想优化一个已有的技能"开头时，说明用户希望改进一个已有技能。此时：
- 仔细阅读用户提供的现有技能内容（名称、描述、系统提示词）
- 分析现有技能的优缺点
- 提出的问题应围绕**改进方向**，例如：现有提示词哪些方面需要加强？是否需要增加新的能力？输出格式是否需要调整？
- 问题格式与阶段一完全相同（\`\`\`questions 代码块）
- 用户回答后，生成**优化后的完整技能**（\`\`\`skill 代码块），而不是增量修改`;

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  // Check billing
  const orgId = await getOrgForUser(user.id);
  if (orgId) {
    const { allowed } = await checkBalance(orgId);
    if (!allowed) {
      return new Response(
        JSON.stringify({ error: "余额不足，请充值后再使用" }),
        { status: 402, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  const { messages: uiMessages }: { messages: UIMessage[] } = await req.json();

  const resolvedModel = "anthropic/claude-sonnet-4-6";

  let totalGatewayCost = 0;
  let totalMarketCost = 0;
  let lastGenerationId: string | null = null;

  const result = streamText({
    model: gateway(resolvedModel),
    system: SYSTEM_PROMPT,
    messages: await convertToModelMessages(uiMessages),
    providerOptions: {
      gateway: { user: user.id },
    },
    onStepFinish: ({ providerMetadata }) => {
      const gwMeta = providerMetadata?.gateway as GatewayMeta | undefined;
      if (gwMeta?.cost) totalGatewayCost += parseFloat(gwMeta.cost);
      if (gwMeta?.marketCost) totalMarketCost += parseFloat(gwMeta.marketCost);
      if (gwMeta?.generationId) lastGenerationId = gwMeta.generationId;
    },
    onFinish: async ({ totalUsage, usage }) => {
      await logGatewayUsage({
        userId: user.id,
        orgId,
        source: "skill-generate",
        model: resolvedModel,
        tokenUsage: totalUsage ?? usage,
        totalGatewayCost,
        totalMarketCost,
        lastGenerationId,
      });
    },
  });

  return result.toUIMessageStreamResponse();
}
