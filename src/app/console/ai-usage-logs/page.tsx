import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AiUsageLogsPage() {
  redirect("/platform/ai-usage-logs");
}
