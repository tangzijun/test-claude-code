import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userSkills = await db
    .select({
      id: skills.id,
      name: skills.name,
      description: skills.description,
      model: skills.model,
    })
    .from(skills)
    .where(eq(skills.userId, user.id))
    .orderBy(desc(skills.createdAt));

  return NextResponse.json(userSkills);
}
