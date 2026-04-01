import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { db } from "@/lib/db";
import { skillDocuments } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { verifySkillAccess } from "@/lib/skills/access";

export async function GET(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const skillId = searchParams.get("skillId");

  if (!skillId) {
    return NextResponse.json(
      { error: "skillId is required" },
      { status: 400 }
    );
  }

  const skill = await verifySkillAccess(skillId, user.id);
  if (!skill) {
    return NextResponse.json({ error: "Skill not found" }, { status: 404 });
  }

  const docs = await db
    .select()
    .from(skillDocuments)
    .where(eq(skillDocuments.skillId, skillId));

  return NextResponse.json(docs);
}

// Link a pre-uploaded OSS file to a skill (creates DB record only, no re-upload)
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { skillId, fileName, fileUrl, textUrl, mediaType, fileSize } = body;

  if (!skillId || !fileName || !fileUrl) {
    return NextResponse.json(
      { error: "Missing skillId, fileName, or fileUrl" },
      { status: 400 }
    );
  }

  const skill = await verifySkillAccess(skillId, user.id);
  if (!skill) {
    return NextResponse.json({ error: "Skill not found" }, { status: 404 });
  }

  const docId = crypto.randomUUID();
  await db.insert(skillDocuments).values({
    id: docId,
    skillId,
    fileName,
    fileUrl,
    textUrl: textUrl ?? null,
    mediaType: mediaType ?? null,
    fileSize: fileSize ?? null,
  });

  const [doc] = await db
    .select()
    .from(skillDocuments)
    .where(eq(skillDocuments.id, docId));

  return NextResponse.json(doc, { status: 201 });
}
