export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";

export default async function TransactionHistoryPage() {
  redirect("/platform/transaction-history");
}
