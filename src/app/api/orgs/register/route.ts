import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orgs, orgMembers } from "@/lib/db/schema";
import { getUser } from "@/lib/auth-server";
import { generateCode } from "@/lib/utils/invite-code";
import { INDUSTRIES, ORG_SCALES } from "@/lib/constants/industries";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Check if already bound
  const [existing] = await db
    .select()
    .from(orgMembers)
    .where(eq(orgMembers.userId, user.id));

  if (existing) {
    return NextResponse.json(
      { error: "您已绑定企业，无法创建新企业" },
      { status: 400 }
    );
  }

  const { name, industry, scale } = await req.json();

  if (!name?.trim()) {
    return NextResponse.json(
      { error: "企业名称不能为空" },
      { status: 400 }
    );
  }

  if (!industry || !(INDUSTRIES as readonly string[]).includes(industry)) {
    return NextResponse.json(
      { error: "请选择有效的行业" },
      { status: 400 }
    );
  }

  if (!scale || !(ORG_SCALES as readonly string[]).includes(scale)) {
    return NextResponse.json(
      { error: "请选择企业规模" },
      { status: 400 }
    );
  }

  const code = generateCode();
  const orgId = crypto.randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(orgs).values({
      id: orgId,
      name: name.trim(),
      code,
      industry,
      scale,
      createdBy: user.id,
    });

    await tx.insert(orgMembers).values({
      userId: user.id,
      orgId,
      role: "owner",
    });
  });

  const [record] = await db
    .select()
    .from(orgs)
    .where(eq(orgs.id, orgId));

  return NextResponse.json(record);
}
