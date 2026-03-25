import { getUser } from "@/lib/auth-server";
import { listManageableAgents } from "@/lib/agent-os-management-application";
import {
  createDrizzleAgentOsManagementQueryAdapter,
} from "@/lib/agent-os-adapters/persistence/drizzle";
import { unauthorizedResponse } from "@/lib/agent-os-adapters/http/contracts";

export async function GET(_req: Request) {
  const user = await getUser();
  if (!user) {
    return unauthorizedResponse();
  }

  const query = createDrizzleAgentOsManagementQueryAdapter();
  const list = await listManageableAgents(
    { userId: user.id },
    { query }
  );

  return Response.json({
    ok: true,
    list,
  });
}
