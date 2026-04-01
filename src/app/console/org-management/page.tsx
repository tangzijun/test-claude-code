import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function InviteCodesPage() {
  redirect("/platform/org-management");
}
