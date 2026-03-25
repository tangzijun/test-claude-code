import { redirect } from "next/navigation";

export default async function AgentWorkspaceIndexPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const { agentId } = await params;
  redirect(`/console/agent-os/${agentId}/contacts`);
}
