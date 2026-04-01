import { streamText, stepCountIs, type UIMessage, convertToModelMessages } from "ai";
import { gateway } from "@ai-sdk/gateway";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { DEFAULT_MODEL } from "@/lib/ai/models";
import {
  skills,
  skillDocuments,
  conversations,
  messages,
  conversationInputSnapshots,
  chatAttachments,
} from "@/lib/db/schema";
import { eq, and, inArray, asc } from "drizzle-orm";
import { buildSystemPrompt } from "@/lib/skills/prompt-builder";
import { builtInTools } from "@/lib/ai/built-in-tools";
import { logGatewayUsage, type GatewayMeta } from "@/lib/ai/usage-logger";
import { checkBalance } from "@/lib/billing/service";
import { buildInputSnapshot } from "@/lib/ai/input-snapshot";
import {
  buildAttachmentContextBlock,
  mergeAttachmentBlocksIntoParts,
} from "@/lib/chat/attachment-context";
import { sanitizeUiMessages } from "@/lib/chat/message-sanitizer";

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

function extractTextParts(message: UIMessage): string[] {
  return (
    message.parts?.flatMap((part) =>
      part.type === "text" ? [part.text] : []
    ) ?? []
  );
}

function formatCurrentShanghaiTime(now: Date): string {
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const lookup = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `当前时间: ${lookup("year")}年${lookup("month")}月${lookup("day")}日 ${lookup("weekday")} ${lookup("hour")}:${lookup("minute")}`;
}

interface AttachmentInfo {
  id: string;
  fileName: string;
  mediaType: string;
  ossUrl: string;
  textUrl: string | null;
  conversationId: string | null;
  messageId: string | null;
}

async function loadAttachmentBlocks(
  attachments: Array<Pick<AttachmentInfo, "fileName" | "ossUrl" | "textUrl">>
): Promise<string[]> {
  const docTexts = await Promise.all(
    attachments.map(async (att) => {
      if (!att.textUrl) return null;
      try {
        const text = await fetch(att.textUrl).then((r) => r.text());
        return buildAttachmentContextBlock({
          fileName: att.fileName,
          ossUrl: att.ossUrl,
          extractedText: text,
        });
      } catch (err) {
        console.error(`[chat] Failed to fetch text for ${att.fileName}:`, err);
        return null;
      }
    })
  );

  return docTexts.filter((text): text is string => Boolean(text));
}

async function hydrateHistoricalAttachmentContext(
  uiMessages: UIMessage[],
  conversationId: string
): Promise<void> {
  const historicalUserMessages = uiMessages.filter(
    (message) => message.role === "user"
  );

  if (historicalUserMessages.length === 0) {
    return;
  }

  const persistedUserMessages = await db
    .select({
      id: messages.id,
      role: messages.role,
    })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        eq(messages.role, "user")
      )
    )
    .orderBy(asc(messages.createdAt));

  const resolvedMessageIds = historicalUserMessages
    .map((_, index) => persistedUserMessages[index]?.id ?? null);
  const historicalUserMessageIds = resolvedMessageIds.filter(
    (id): id is string => Boolean(id)
  );

  if (historicalUserMessageIds.length === 0) {
    return;
  }

  const historicalAttachments = await db
    .select({
      id: chatAttachments.id,
      fileName: chatAttachments.fileName,
      mediaType: chatAttachments.mediaType,
      ossUrl: chatAttachments.ossUrl,
      textUrl: chatAttachments.textUrl,
      conversationId: chatAttachments.conversationId,
      messageId: chatAttachments.messageId,
    })
    .from(chatAttachments)
    .where(
      and(
        eq(chatAttachments.conversationId, conversationId),
        inArray(chatAttachments.messageId, historicalUserMessageIds)
      )
    );

  if (historicalAttachments.length === 0) {
    return;
  }

  const attachmentsByMessageId = new Map<string, AttachmentInfo[]>();
  for (const attachment of historicalAttachments) {
    if (!attachment.messageId) continue;
    const items = attachmentsByMessageId.get(attachment.messageId) ?? [];
    items.push(attachment);
    attachmentsByMessageId.set(attachment.messageId, items);
  }

  await Promise.all(
    historicalUserMessages.map(async (message, index) => {
      if (message.role !== "user") return;
      const resolvedMessageId = resolvedMessageIds[index];
      if (!resolvedMessageId) return;

      const attachments = attachmentsByMessageId.get(resolvedMessageId);
      if (!attachments?.length) return;

      const attachmentBlocks = await loadAttachmentBlocks(attachments);
      if (attachmentBlocks.length === 0) return;

      const existingTextParts = (message.parts ?? []).filter(
        (part): part is { type: "text"; text: string } => part.type === "text"
      );
      message.parts = mergeAttachmentBlocksIntoParts(
        attachmentBlocks,
        existingTextParts
      );
    })
  );
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const {
    messages: uiMessages,
    conversationId,
    modelOverride,
    attachmentIds,
  }: {
    messages: UIMessage[];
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

  const orgId = conversation.orgId ?? null;
  if (orgId) {
    const { allowed } = await checkBalance(orgId);
    if (!allowed) {
      return new Response(
        JSON.stringify({ error: "余额不足，请充值后再使用" }),
        { status: 402, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  // Resolve agent/skill ID
  const resolvedSkillId = conversation.agentId;

  // Load agent and verify access via org ownership.
  let skill: typeof skills.$inferSelect | null = null;
  if (resolvedSkillId) {
    const [found] = await db
      .select()
      .from(skills)
      .where(eq(skills.id, resolvedSkillId));
    if (!found) {
      return new Response("Skill not found", { status: 404 });
    }
    if (found.orgId && orgId && found.orgId !== orgId) {
      return new Response("Skill not found", { status: 404 });
    }
    skill = found;
  }

  // Build system prompt
  const now = new Date();
  const dateInfo = formatCurrentShanghaiTime(now);
  let systemPrompt = dateInfo;
  if (skill) {
    const skillPrompt = await buildSkillSystemPrompt(skill);
    systemPrompt = skillPrompt ? `${dateInfo}\n\n${skillPrompt}` : dateInfo;
  }

  // Load attachments from DB if provided
  let attachments: AttachmentInfo[] = [];
  let userMessageId: string | null = null;
  if (attachmentIds && attachmentIds.length > 0) {
    attachments = await db
      .select({
        id: chatAttachments.id,
        fileName: chatAttachments.fileName,
        mediaType: chatAttachments.mediaType,
        ossUrl: chatAttachments.ossUrl,
        textUrl: chatAttachments.textUrl,
        conversationId: chatAttachments.conversationId,
        messageId: chatAttachments.messageId,
      })
      .from(chatAttachments)
      .where(inArray(chatAttachments.id, attachmentIds));

    const hasInvalidAttachment =
      attachments.length !== attachmentIds.length ||
      attachments.some(
        (attachment) =>
          attachment.conversationId !== conversationId ||
          attachment.messageId !== null
      );

    if (hasInvalidAttachment) {
      return Response.json(
        { error: "Invalid or already-consumed attachments" },
        { status: 400 }
      );
    }
  }

  await hydrateHistoricalAttachmentContext(uiMessages, conversationId);

  // Save user message (last message in the array)
  const lastMessage = uiMessages[uiMessages.length - 1];
  if (lastMessage?.role === "user") {
    const textContent = extractTextParts(lastMessage).join("");
    const fallbackAttachmentSummary =
      attachments.length > 0
        ? attachments.map((a) => `[文件] ${a.fileName}`).join("\n")
        : "";
    const persistedContent = textContent.trim() || fallbackAttachmentSummary;

    const [insertedMsg] = await db.insert(messages).values({
      conversationId,
      role: "user",
      content: persistedContent,
    }).$returningId();
    userMessageId = insertedMsg?.id ?? null;

    // Link attachments to this message
    if (attachmentIds && attachmentIds.length > 0 && userMessageId) {
      await db
        .update(chatAttachments)
        .set({ messageId: userMessageId })
        .where(inArray(chatAttachments.id, attachmentIds));
    }

    // Auto-generate title from first user message (fall back to file names)
    if (!conversation.title) {
      const title =
        persistedContent.slice(0, 100) ||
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
    const attachmentBlocks = await loadAttachmentBlocks(attachments);

    if (attachmentBlocks.length > 0) {
      const existingTextParts = (lastMessage.parts ?? []).filter(
        (part): part is { type: "text"; text: string } => part.type === "text"
      );
      lastMessage.parts = mergeAttachmentBlocksIntoParts(
        attachmentBlocks,
        existingTextParts
      );
    }
  }

  const resolvedModel =
    skill?.model ||
    conversation.model ||
    modelOverride ||
    DEFAULT_MODEL;
  const sanitizedUiMessages = sanitizeUiMessages(uiMessages);
  const modelMessages = await convertToModelMessages(sanitizedUiMessages);

  if (lastMessage?.role === "user") {
    const snapshot = buildInputSnapshot({
      systemPrompt,
      model: resolvedModel,
      modelMessages,
    });

    try {
      await db.insert(conversationInputSnapshots).values({
        conversationId,
        userMessageId,
        model: snapshot.model,
        systemPrompt: snapshot.systemPrompt,
        inputMessages: snapshot.inputMessages,
      });
    } catch (error) {
      console.error("[chat] Failed to persist input snapshot:", error);
    }
  }

  // Accumulate Gateway cost across all steps (tool-use may trigger multiple generations)
  let totalGatewayCost = 0;
  let totalMarketCost = 0;
  let lastGenerationId: string | null = null;

  const result = streamText({
    model: gateway(resolvedModel),
    system: systemPrompt || undefined,
    messages: modelMessages,
    tools: builtInTools as Parameters<typeof streamText>[0]["tools"],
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
