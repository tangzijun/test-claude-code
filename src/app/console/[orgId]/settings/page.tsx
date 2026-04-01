import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { orgMembers, orgs } from "@/lib/db/schema";
import { ProfileForm } from "@/components/settings/profile-form";
import { OrgInfo } from "@/components/settings/org-info";
import { requireOrgMember } from "@/lib/org-member";

export const dynamic = "force-dynamic";

export default async function ConsoleOrgSettingsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const user = await getUser();

  if (!user) {
    redirect("/auth/login");
  }

  await requireOrgMember(user.id, orgId);

  const [binding] = await db
    .select({
      codeName: orgs.name,
      code: orgs.code,
      boundAt: orgMembers.boundAt,
    })
    .from(orgMembers)
    .innerJoin(orgs, eq(orgMembers.orgId, orgs.id))
    .where(and(eq(orgMembers.userId, user.id), eq(orgMembers.orgId, orgId)));

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">个人设置</h1>
          <p className="text-muted-foreground">管理你的个人信息与当前企业绑定信息</p>
        </div>
        <ProfileForm
          initialData={{
            name: user.name ?? "",
            phone: user.phoneNumber ?? "",
            email: user.email ?? "",
          }}
        />
        <OrgInfo
          binding={
            binding
              ? {
                  codeName: binding.codeName,
                  code: binding.code,
                  boundAt: binding.boundAt.toISOString(),
                }
              : null
          }
        />
      </div>
    </div>
  );
}
