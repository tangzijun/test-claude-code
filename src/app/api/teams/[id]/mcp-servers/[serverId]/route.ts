import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { mcpServers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { verifyTeamMembership, verifyTeamManager } from "@/lib/team-auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; serverId: string }> }
) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: teamId, serverId } = await params;
  const membership = await verifyTeamMembership(teamId, user.id);
  if (!membership) {
    return new Response("Not a member", { status: 403 });
  }

  const [server] = await db
    .select()
    .from(mcpServers)
    .where(and(eq(mcpServers.id, serverId), eq(mcpServers.teamId, teamId)));

  if (!server) {
    return new Response("Not found", { status: 404 });
  }

  return Response.json(server);
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; serverId: string }> }
) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: teamId, serverId } = await params;
  const manager = await verifyTeamManager(teamId, user.id);
  if (!manager) {
    return Response.json({ error: "Admin or owner only" }, { status: 403 });
  }

  const { name, config, enabled } = await req.json();

  const updateData: Partial<{
    name: string;
    config: unknown;
    enabled: boolean;
    updatedAt: Date;
  }> = { updatedAt: new Date() };

  if (name !== undefined) updateData.name = name;
  if (config !== undefined) updateData.config = config;
  if (enabled !== undefined) updateData.enabled = enabled;

  await db
    .update(mcpServers)
    .set(updateData)
    .where(and(eq(mcpServers.id, serverId), eq(mcpServers.teamId, teamId)));

  const [updated] = await db
    .select()
    .from(mcpServers)
    .where(and(eq(mcpServers.id, serverId), eq(mcpServers.teamId, teamId)));

  if (!updated) {
    return new Response("Not found", { status: 404 });
  }

  return Response.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; serverId: string }> }
) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: teamId, serverId } = await params;
  const manager = await verifyTeamManager(teamId, user.id);
  if (!manager) {
    return Response.json({ error: "Admin or owner only" }, { status: 403 });
  }

  const [existing] = await db
    .select()
    .from(mcpServers)
    .where(and(eq(mcpServers.id, serverId), eq(mcpServers.teamId, teamId)));

  if (!existing) {
    return new Response("Not found", { status: 404 });
  }

  await db
    .delete(mcpServers)
    .where(and(eq(mcpServers.id, serverId), eq(mcpServers.teamId, teamId)));

  return new Response(null, { status: 204 });
}
