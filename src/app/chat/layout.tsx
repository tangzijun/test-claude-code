import { Header } from "@/components/layout/header";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { conversations, skills } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { ChatSidebar } from "@/components/chat/chat-sidebar";

export default async function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const convos = await db
    .select({
      id: conversations.id,
      title: conversations.title,
      skillName: skills.name,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .innerJoin(skills, eq(conversations.skillId, skills.id))
    .where(eq(conversations.userId, user.id))
    .orderBy(desc(conversations.updatedAt));

  const serialized = convos.map((c) => ({
    ...c,
    updatedAt: c.updatedAt.toISOString(),
  }));

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <ChatSidebar conversations={serialized} />
        <main className="flex flex-1 flex-col overflow-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
