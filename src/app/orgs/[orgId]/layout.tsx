import { redirect } from "next/navigation";
import { Header } from "@/components/layout/header";
import { OrgContextNav } from "@/components/layout/org-context-nav";
import { getUser } from "@/lib/auth-server";
import { getOrgMembership } from "@/lib/org-member";

export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
}) {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const { orgId } = await params;
  const membership = await getOrgMembership(user.id, orgId);
  if (!membership) {
    redirect("/auth/choose-org");
  }

  return (
    <div className="flex h-dvh flex-col">
      <Header />
      <OrgContextNav orgId={orgId} />
      <main className="flex-1 overflow-y-auto bg-gray-50/30 p-6">{children}</main>
    </div>
  );
}
