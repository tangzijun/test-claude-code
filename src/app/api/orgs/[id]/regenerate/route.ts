import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs } from "@/lib/db/schema";
import { generateCode } from "@/lib/utils/invite-code";
import { requireOrgOwnerOrAdmin } from "@/lib/org-auth";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await requireOrgOwnerOrAdmin(id);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const newCode = generateCode();

  await db
    .update(orgs)
    .set({ code: newCode, updatedAt: new Date() })
    .where(eq(orgs.id, id));

  return NextResponse.json({ code: newCode });
}
