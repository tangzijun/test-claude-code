import { notFound } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { mcpServers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { McpServerForm } from "@/components/mcp/mcp-server-form";
import Link from "next/link";

export default async function EditMcpServerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getUser();
  if (!user) return null;

  const [server] = await db
    .select()
    .from(mcpServers)
    .where(and(eq(mcpServers.id, id), eq(mcpServers.userId, user.id)));

  if (!server) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/console/mcp"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        返回
      </Link>
      <McpServerForm initialData={server} />
    </div>
  );
}
