import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ConversationStatsPage() {
  redirect("/platform/conversation-stats");
}
