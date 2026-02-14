import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skillDocuments, skills } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  // Verify skill ownership
  const [skill] = await db
    .select()
    .from(skills)
    .where(and(eq(skills.id, skillId), eq(skills.userId, user.id)));

  if (!skill) {
    return NextResponse.json({ error: "Skill not found" }, { status: 404 });
  }

  const docs = await db
    .select()
    .from(skillDocuments)
    .where(eq(skillDocuments.skillId, skillId));

  return NextResponse.json(docs);
}
