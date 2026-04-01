import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/admin-auth";

export async function GET() {
  const admin = await requirePermission("isSuperAdmin");
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const apiKey = process.env.AI_GATEWAY_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI_GATEWAY_API_KEY not configured" },
      { status: 500 }
    );
  }

  const res = await fetch("https://ai-gateway.vercel.sh/v1/credits", {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "Failed to fetch credits from Gateway" },
      { status: 502 }
    );
  }

  const data = await res.json();
  return NextResponse.json(data);
}
