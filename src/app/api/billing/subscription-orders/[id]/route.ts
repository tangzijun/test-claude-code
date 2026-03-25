import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import { getSubscriptionOrderForUser } from "@/lib/billing/subscription";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const order = await getSubscriptionOrderForUser({
    orderId: id,
    userId: user.id,
  });

  if (!order) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(order);
}
