import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import {
  listDigitalEmployeeRuns,
  runDigitalEmployeeTaskNow,
} from "@/lib/digital-employees/service";
import {
  mapDigitalEmployeeDetailError,
  mapDigitalEmployeeTaskRunError,
} from "@/lib/digital-employees/runtime-route-contracts";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(_: Request, context: RouteContext) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const result = await listDigitalEmployeeRuns(user.id, id);
    if (!result) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (error) {
    const response = mapDigitalEmployeeDetailError(error);
    const { status, ...body } = response;
    return NextResponse.json(body, { status });
  }
}

export async function POST(req: Request, context: RouteContext) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const taskId = typeof body?.taskId === "string" ? body.taskId : null;

  if (!taskId) {
    return NextResponse.json({ error: "taskId is required" }, { status: 400 });
  }

  try {
    const result = await runDigitalEmployeeTaskNow({
      userId: user.id,
      employeeId: id,
      taskId,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const response = mapDigitalEmployeeTaskRunError(error);
    const { status, ...body } = response;
    return NextResponse.json(body, { status });
  }
}
