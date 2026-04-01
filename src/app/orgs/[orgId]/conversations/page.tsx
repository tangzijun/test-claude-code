import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { conversations, skills } from "@/lib/db/schema";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function OrgConversationsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const user = await getUser();
  if (!user) {
    return null;
  }

  const rows = await db
    .select({
      id: conversations.id,
      title: conversations.title,
      updatedAt: conversations.updatedAt,
      agentId: conversations.agentId,
      agentName: skills.name,
      agentDescription: skills.description,
    })
    .from(conversations)
    .leftJoin(skills, eq(conversations.agentId, skills.id))
    .where(
      and(eq(conversations.userId, user.id), eq(conversations.orgId, orgId))
    )
    .orderBy(desc(conversations.updatedAt));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">企业会话</h1>
          <p className="text-muted-foreground">
            查看当前企业下你最近使用过的 Agent 对话。
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/orgs/${orgId}/agents`}>返回 Agent 列表</Link>
        </Button>
      </div>

      {rows.length === 0 ? (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle>还没有对话</CardTitle>
            <CardDescription>
              从企业 Agent 列表进入任意 Agent 后，点击“开始对话”即可在这里看到记录。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href={`/orgs/${orgId}/agents`}>去开始第一段对话</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {rows.map((row) => (
            <Link
              key={row.id}
              href={`/orgs/${orgId}/conversations/${row.id}`}
              className="block"
            >
              <Card className="transition-colors hover:border-foreground/20 hover:bg-muted/20">
                <CardHeader className="gap-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <CardTitle className="line-clamp-1 text-base">
                        {row.title || "未命名对话"}
                      </CardTitle>
                      <CardDescription className="mt-1 line-clamp-1">
                        {row.agentName || "未知 Agent"}
                      </CardDescription>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {format(new Date(row.updatedAt), "yyyy年MM月dd日 HH:mm", {
                        locale: zhCN,
                      })}
                    </span>
                  </div>
                </CardHeader>
                {row.agentDescription && (
                  <CardContent className="pt-0 text-sm text-muted-foreground">
                    <p className="line-clamp-2">{row.agentDescription}</p>
                  </CardContent>
                )}
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
