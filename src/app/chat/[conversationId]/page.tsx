import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { conversations, messages, skills } from "@/lib/db/schema";
import { eq, and, asc } from "drizzle-orm";
import { ChatInterface } from "@/components/chat/chat-interface";
import { AuthButton } from "@/components/auth/auth-button";
import Link from "next/link";
import type { UIMessage } from "ai";

export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ conversationId: string }>;
  searchParams: Promise<{ q?: string; model?: string }>;
}) {
  const { conversationId } = await params;
  const { q: initialMessage, model: modelOverride } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.userId, user.id)
      )
    );

  if (!conversation) notFound();

  const skill = conversation.skillId
    ? await db
        .select()
        .from(skills)
        .where(eq(skills.id, conversation.skillId))
        .then((rows) => rows[0] ?? null)
    : null;

  const dbMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt));

  const initialMessages: UIMessage[] = dbMessages.map((msg) => ({
    id: msg.id,
    role: msg.role as "user" | "assistant",
    content: msg.content,
    parts: [{ type: "text" as const, text: msg.content }],
  }));

  const skillInitials = skill?.name.slice(0, 2).toUpperCase() ?? null;

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Gradient background */}
      <div className="fixed inset-0 -z-10 bg-gradient-to-br from-slate-100 via-blue-50/60 to-white">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 60% 50% at 50% 45%, rgba(186,210,235,0.35) 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Top bar — fixed at top */}
      <div className="shrink-0 z-10 flex items-center justify-between px-4 py-3 backdrop-blur-sm bg-white/60 border-b border-white/40 shadow-sm">
        {/* Left: back button */}
        <Link
          href="/chat"
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M15 18l-6-6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          返回
        </Link>

        {/* Center: title + skill name */}
        <div className="flex flex-col items-center">
          <span className="text-sm font-medium text-gray-800 line-clamp-1">
            {conversation.title || "新对话"}
          </span>
          {skill && (
            <span className="flex items-center gap-1 text-xs text-gray-400">
              <span className="text-blue-400">✦</span>
              {skill.name}
            </span>
          )}
        </div>

        {/* Right: skill avatar + user avatar */}
        <div className="flex items-center gap-2">
          {skillInitials && (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-slate-200 text-xs font-semibold text-blue-700">
              {skillInitials}
            </div>
          )}
          <AuthButton user={user} />
        </div>
      </div>

      {/* Chat interface */}
      <div className="flex flex-1 min-h-0 flex-col">
        <ChatInterface
          conversationId={conversationId}
          skillId={conversation.skillId ?? undefined}
          initialMessages={initialMessages}
          initialMessage={initialMessage}
          modelOverride={modelOverride}
        />
      </div>
    </div>
  );
}
