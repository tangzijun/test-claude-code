import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { mcpServers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;

  const [server] = await db
    .select()
    .from(mcpServers)
    .where(and(eq(mcpServers.id, id), eq(mcpServers.userId, user.id)));

  if (!server) {
    return new Response("Not found", { status: 404 });
  }

  return Response.json(server);
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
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
    .where(and(eq(mcpServers.id, id), eq(mcpServers.userId, user.id)));

  const [updated] = await db
    .select()
    .from(mcpServers)
    .where(and(eq(mcpServers.id, id), eq(mcpServers.userId, user.id)));

  if (!updated) {
    return new Response("Not found", { status: 404 });
  }

  return Response.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;

  const [existing] = await db
    .select()
    .from(mcpServers)
    .where(and(eq(mcpServers.id, id), eq(mcpServers.userId, user.id)));

  if (!existing) {
    return new Response("Not found", { status: 404 });
  }

  await db
    .delete(mcpServers)
    .where(and(eq(mcpServers.id, id), eq(mcpServers.userId, user.id)));

  return new Response(null, { status: 204 });
}
