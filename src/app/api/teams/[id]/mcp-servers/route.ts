import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { mcpServers } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { verifyTeamMembership, verifyTeamManager } from "@/lib/team-auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: teamId } = await params;
  const membership = await verifyTeamMembership(teamId, user.id);
  if (!membership) {
    return new Response("Not a member", { status: 403 });
  }

  const servers = await db
    .select()
    .from(mcpServers)
    .where(eq(mcpServers.teamId, teamId))
    .orderBy(desc(mcpServers.createdAt));

  return Response.json(servers);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: teamId } = await params;
  const manager = await verifyTeamManager(teamId, user.id);
  if (!manager) {
    return Response.json({ error: "Admin or owner only" }, { status: 403 });
  }

  const { name, config }: { name: string; config: unknown } = await req.json();
  if (!name || !config) {
    return new Response("name and config are required", { status: 400 });
  }

  const serverId = crypto.randomUUID();
  await db.insert(mcpServers).values({
    id: serverId,
    userId: user.id,
    teamId,
    name,
    config,
  });

  const [server] = await db
    .select()
    .from(mcpServers)
    .where(eq(mcpServers.id, serverId));

  return Response.json(server, { status: 201 });
}
