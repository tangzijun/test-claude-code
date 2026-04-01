export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/auth-server";
import { listOrgMemberships } from "@/lib/org-member";

export default async function ConsolePage() {
  const user = await getUser();
  if (!user) return null;

  const memberships = await listOrgMemberships(user.id);
  if (memberships.length > 0) {
    redirect(`/console/${memberships[0].orgId}`);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center gap-4 py-16 text-center">
      <h1 className="text-2xl font-bold">还没有企业上下文</h1>
      <p className="text-muted-foreground">
        先加入一个企业或创建企业，之后系统会跳转到对应企业的 Agent 工作台。
      </p>
      <div className="flex gap-3">
        <Button asChild>
          <Link href="/auth/choose-org">选择企业</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/auth/register-org">创建企业</Link>
        </Button>
      </div>
    </div>
  );
}
