import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { skills } from "@/lib/db/schema";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { name, description, systemPrompt, model, temperature } = body;

  if (!name?.trim() || !systemPrompt?.trim()) {
    return NextResponse.json(
      { error: "Name and system prompt are required" },
      { status: 400 }
    );
  }

  const [skill] = await db
    .insert(skills)
    .values({
      userId: user.id,
      name: name.trim(),
      description: description || null,
      systemPrompt: systemPrompt.trim(),
      model: model || "anthropic/claude-sonnet-4-5",
      temperature: temperature ?? 0.7,
    })
    .returning();

  return NextResponse.json(skill);
}
