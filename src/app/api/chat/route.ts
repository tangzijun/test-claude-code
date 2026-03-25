import { streamText, stepCountIs, type UIMessage, convertToModelMessages } from "ai";
import { createMCPClient } from "@ai-sdk/mcp";
import { gateway } from "@ai-sdk/gateway";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { DEFAULT_MODEL } from "@/lib/ai/models";
import {
  skills,
  skillDocuments,
  conversations,
  messages,
  mcpServers,
  chatAttachments,
} from "@/lib/db/schema";
import { eq, and, or, inArray, isNull } from "drizzle-orm";
import { buildSystemPrompt } from "@/lib/skills/prompt-builder";
import { getUserTeamIds } from "@/lib/team-auth";
import { builtInTools } from "@/lib/ai/built-in-tools";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { logGatewayUsage, type GatewayMeta } from "@/lib/ai/usage-logger";
import { getOrgForUser, checkBalance } from "@/lib/billing/service";

async function buildSkillSystemPrompt(
  skill: typeof skills.$inferSelect,
): Promise<string> {
  const docs = await db
    .select({
      fileName: skillDocuments.fileName,
      textUrl: skillDocuments.textUrl,
    })
    .from(skillDocuments)
    .where(eq(skillDocuments.skillId, skill.id));

  return buildSystemPrompt(skill.systemPrompt || "", docs);
}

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

  const {
    messages: uiMessages,
    skillId,
    conversationId,
    modelOverride,
    attachmentIds,
  }: {
    messages: UIMessage[];
    skillId?: string;
    conversationId: string;
    modelOverride?: string;
    attachmentIds?: string[];
  } = await req.json();

  // Verify conversation ownership
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, user.id)
      )
    );

  if (!conversation) {
    return new Response("Conversation not found", { status: 404 });
  }

  // Resolve skill ID
  const resolvedSkillId = skillId ?? conversation.skillId;

  // Load skill and verify access (personal or org member)
  let skill: typeof skills.$inferSelect | null = null;
  const userTeamIds = await getUserTeamIds(user.id);
  if (resolvedSkillId) {
    const [found] = await db
      .select()
      .from(skills)
      .where(eq(skills.id, resolvedSkillId));
    if (!found) {
      return new Response("Skill not found", { status: 404 });
    }
    const isOwner = found.userId === user.id;
    const isTeamMember = found.teamId ? userTeamIds.includes(found.teamId) : false;
    if (!isOwner && !isTeamMember) {
      return new Response("Skill not found", { status: 404 });
    }
    skill = found;
  }

  // Build system prompt
  const now = new Date();
  const dateInfo = `当前时间: ${format(now, "yyyy年M月d日 EEEE HH:mm", { locale: zhCN })}`;
  let systemPrompt = dateInfo;
  if (skill) {
    const skillPrompt = await buildSkillSystemPrompt(skill);
    systemPrompt = skillPrompt ? `${dateInfo}\n\n${skillPrompt}` : dateInfo;
  }

  // Load attachments from DB if provided
  interface AttachmentInfo {
    id: string;
    fileName: string;
    mediaType: string;
    ossUrl: string;
    textUrl: string | null;
  }
  let attachments: AttachmentInfo[] = [];
  if (attachmentIds && attachmentIds.length > 0) {
    attachments = await db
      .select({
        id: chatAttachments.id,
        fileName: chatAttachments.fileName,
        mediaType: chatAttachments.mediaType,
        ossUrl: chatAttachments.ossUrl,
        textUrl: chatAttachments.textUrl,
      })
      .from(chatAttachments)
      .where(inArray(chatAttachments.id, attachmentIds));
  }

  // Save user message (last message in the array)
  const lastMessage = uiMessages[uiMessages.length - 1];
  if (lastMessage?.role === "user") {
    const textContent =
      lastMessage.parts
        ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
        .map((p) => p.text)
        .join("") || "";

    const [insertedMsg] = await db.insert(messages).values({
      conversationId,
      role: "user",
      content: textContent,
    }).$returningId();

    // Link attachments to this message
    if (attachmentIds && attachmentIds.length > 0 && insertedMsg) {
      await db
        .update(chatAttachments)
        .set({ messageId: insertedMsg.id })
        .where(inArray(chatAttachments.id, attachmentIds));
    }

    // Auto-generate title from first user message (fall back to file names)
    if (!conversation.title) {
      const title =
        textContent.slice(0, 100) ||
        (attachments.length > 0
          ? attachments.map((a) => a.fileName).join(", ").slice(0, 100)
          : "New conversation");
      await db
        .update(conversations)
        .set({ title, updatedAt: new Date() })
        .where(eq(conversations.id, conversationId));
    }
  }

  // Inject attachments into the last user message for the model
  if (attachments.length > 0 && lastMessage?.role === "user") {
    // Fetch extracted text (OCR for images, parsed text for documents) in parallel
    const docTexts = await Promise.all(
      attachments.map(async (att) => {
        if (!att.textUrl) return null;
        try {
          const text = await fetch(att.textUrl).then((r) => r.text());
          return text ? `[文件: ${att.fileName}]\n${text}` : null;
        } catch (err) {
          console.error(`[chat] Failed to fetch text for ${att.fileName}:`, err);
          return null;
        }
      })
    );

    const textContext = docTexts.filter(Boolean).join("\n\n");

    // Inject extracted text before user message text
    if (textContext) {
      const textPart = lastMessage.parts?.find(
        (p): p is { type: "text"; text: string } => p.type === "text"
      );
      if (textPart) {
        textPart.text = `${textContext}\n\n${textPart.text}`;
      }
    }
  }

  // Load enabled MCP servers for this user (personal + team)
  const mcpConditions = [
    and(eq(mcpServers.userId, user.id), isNull(mcpServers.teamId), eq(mcpServers.enabled, true)),
  ];
  if (userTeamIds.length > 0) {
    mcpConditions.push(
      and(inArray(mcpServers.teamId, userTeamIds), eq(mcpServers.enabled, true))!
    );
  }
  const userMcpServers = await db
    .select()
    .from(mcpServers)
    .where(or(...mcpConditions));

  const mcpClientResults = await Promise.allSettled(
    userMcpServers.map((s) =>
      createMCPClient({ transport: s.config as Parameters<typeof createMCPClient>[0]["transport"] })
    )
  );

  // Log MCP connection results
  mcpClientResults.forEach((result, i) => {
    const server = userMcpServers[i];
    if (result.status === "fulfilled") {
      console.log(`[MCP] ✓ Connected: "${server.name}"`);
    } else {
      console.error(`[MCP] ✗ Failed: "${server.name}" —`, result.reason);
    }
  });

  const successfulServers: { client: Awaited<ReturnType<typeof createMCPClient>>; name: string }[] = [];
  mcpClientResults.forEach((result, i) => {
    if (result.status === "fulfilled") {
      successfulServers.push({ client: result.value, name: userMcpServers[i].name });
    }
  });

  const toolSets = await Promise.all(successfulServers.map(({ client }) => client.tools()));
  const mcpTools = Object.assign({}, ...toolSets) as Record<string, unknown>;

  // Log loaded tools per server
  toolSets.forEach((toolSet, i) => {
    const toolNames = Object.keys(toolSet);
    console.log(`[MCP] "${successfulServers[i].name}" tools (${toolNames.length}): ${toolNames.join(", ")}`);
  });
  if (successfulServers.length === 0) {
    console.log("[MCP] No MCP servers loaded");
  }

  const mcpClients = successfulServers.map(({ client }) => client);

  const allTools = { ...builtInTools, ...mcpTools } as Parameters<typeof streamText>[0]["tools"];

  const resolvedModel = modelOverride ?? DEFAULT_MODEL;

  // Accumulate Gateway cost across all steps (tool-use may trigger multiple generations)
  let totalGatewayCost = 0;
  let totalMarketCost = 0;
  let lastGenerationId: string | null = null;

  const result = streamText({
    model: gateway(resolvedModel),
    system: systemPrompt || undefined,
    messages: await convertToModelMessages(uiMessages),
    tools: allTools,
    providerOptions: {
      gateway: { user: user.id },
    },
    stopWhen: stepCountIs(5),
    onStepFinish: ({ providerMetadata }) => {
      const gwMeta = providerMetadata?.gateway as GatewayMeta | undefined;
      if (gwMeta?.cost) totalGatewayCost += parseFloat(gwMeta.cost);
      if (gwMeta?.marketCost) totalMarketCost += parseFloat(gwMeta.marketCost);
      if (gwMeta?.generationId) lastGenerationId = gwMeta.generationId;
    },
    onFinish: async ({ text, totalUsage, usage }) => {
      await Promise.all(mcpClients.map((c) => c.close().catch(() => {})));
      const cleanText = text
        .replace(/<think>[\s\S]*?<\/think>/g, "")
        .replace(/<\/?answer>/g, "")
        .trim();
      const tokenUsage = totalUsage ?? usage;
      const [insertedMsg] = await db.insert(messages).values({
        conversationId,
        role: "assistant",
        content: cleanText,
        model: resolvedModel,
        promptTokens: tokenUsage?.inputTokens ?? null,
        completionTokens: tokenUsage?.outputTokens ?? null,
        cacheReadTokens: tokenUsage?.inputTokenDetails?.cacheReadTokens ?? null,
        cacheWriteTokens: tokenUsage?.inputTokenDetails?.cacheWriteTokens ?? null,
        reasoningTokens: tokenUsage?.outputTokenDetails?.reasoningTokens ?? null,
      }).$returningId();
      await db
        .update(conversations)
        .set({ model: resolvedModel, updatedAt: new Date() })
        .where(eq(conversations.id, conversationId));
      await logGatewayUsage({
        userId: user.id,
        orgId,
        source: "chat",
        messageId: insertedMsg?.id,
        conversationId,
        model: resolvedModel,
        tokenUsage,
        totalGatewayCost,
        totalMarketCost,
        lastGenerationId,
      });
    },
  });

  return result.toUIMessageStreamResponse();
}
