export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";

export default async function PlanManagementPage() {
  redirect("/platform/plan-management");
}
