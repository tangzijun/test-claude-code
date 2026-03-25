import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { mcpServers } from "@/lib/db/schema";
import { eq, desc, and, isNull } from "drizzle-orm";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const servers = await db
    .select()
    .from(mcpServers)
    .where(and(eq(mcpServers.userId, user.id), isNull(mcpServers.teamId)))
    .orderBy(desc(mcpServers.createdAt));

  return Response.json(servers);
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { name, config }: { name: string; config: unknown } = await req.json();

  if (!name || !config) {
    return new Response("name and config are required", { status: 400 });
  }

  const serverId = crypto.randomUUID();
  await db.insert(mcpServers).values({
    id: serverId,
    userId: user.id,
    name,
    config,
  });
  const [server] = await db
    .select()
    .from(mcpServers)
    .where(eq(mcpServers.id, serverId));

  return Response.json(server, { status: 201 });
}
