export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { requirePermission } from "@/lib/admin-auth";
import { TransactionHistory } from "@/components/transaction-history/transaction-history";

export default async function TransactionHistoryPage() {
  const user = await getUser();
  if (!user) {
    redirect("/auth/login");
  }

  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    redirect("/console");
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">交易流水</h1>
      <TransactionHistory />
    </div>
  );
}
