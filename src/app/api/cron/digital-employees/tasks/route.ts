import { NextRequest, NextResponse } from "next/server";
import { executeDueDigitalEmployeeTasks } from "@/lib/digital-employees/service";
import { buildDigitalEmployeeSchedulerResponse } from "@/lib/digital-employees/runtime-route-contracts";

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const results = await executeDueDigitalEmployeeTasks(now);
    const response = buildDigitalEmployeeSchedulerResponse(results, now);
    return NextResponse.json(response.body, { status: response.status });
  } catch (error) {
    console.error("[cron/digital-employees/tasks] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
