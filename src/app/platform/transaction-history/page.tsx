import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { requirePermission } from "@/lib/admin-auth";
import { TransactionHistory } from "@/components/transaction-history/transaction-history";

export const dynamic = "force-dynamic";

export default async function PlatformTransactionHistoryPage() {
  const user = await getUser();
  if (!user) redirect("/auth/login?redirect=/platform/transaction-history");

  const admin = await requirePermission("canManageOrgs");
  if (!admin) {
    redirect("/platform");
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">交易流水</h1>
      <TransactionHistory />
    </div>
  );
}

