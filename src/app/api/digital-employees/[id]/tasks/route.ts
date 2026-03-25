import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import {
  createDigitalEmployeeTask,
  listDigitalEmployeeTasks,
  updateDigitalEmployeeTaskSchedule,
  updateDigitalEmployeeTaskStatus,
} from "@/lib/digital-employees/service";
import {
  mapDigitalEmployeeDetailError,
  mapDigitalEmployeeTaskCreateError,
  mapDigitalEmployeeTaskGovernanceError,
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
    const result = await listDigitalEmployeeTasks(user.id, id);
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
  const goal = typeof body?.goal === "string" ? body.goal.trim() : "";

  if (!goal) {
    return NextResponse.json({ error: "goal is required" }, { status: 400 });
  }

  try {
    const taskId = await createDigitalEmployeeTask({
      userId: user.id,
      employeeId: id,
      goal,
      scheduleType: body?.scheduleType,
      scheduleConfig: body?.scheduleConfig,
      targetAudience: body?.targetAudience,
      deliveryChannel: body?.deliveryChannel,
      contentScope: body?.contentScope,
      toolRequirements: body?.toolRequirements,
    });

    return NextResponse.json({ id: taskId }, { status: 201 });
  } catch (error) {
    const response = mapDigitalEmployeeTaskCreateError(error);
    const { status, ...body } = response;
    return NextResponse.json(body, { status });
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const taskId = typeof body?.taskId === "string" ? body.taskId : null;
  const hasSchedule = typeof body?.schedule === "string";
  const hasAction = typeof body?.action === "string";
  const allowedActions = new Set(["pause", "resume", "archive"]);

  if (!taskId) {
    return NextResponse.json({ error: "taskId is required" }, { status: 400 });
  }

  if (!hasSchedule && !hasAction) {
    return NextResponse.json(
      { error: "schedule or action is required" },
      { status: 400 }
    );
  }

  if (hasAction && !allowedActions.has(body.action)) {
    return NextResponse.json({ error: "invalid task action" }, { status: 400 });
  }

  try {
    const task =
      hasSchedule
        ? await updateDigitalEmployeeTaskSchedule({
            userId: user.id,
            employeeId: id,
            taskId,
            schedule: body.schedule,
          })
        : await updateDigitalEmployeeTaskStatus({
            userId: user.id,
            employeeId: id,
            taskId,
            action: body?.action,
          });

    return NextResponse.json({ task });
  } catch (error) {
    const response = mapDigitalEmployeeTaskGovernanceError(error);
    const { status, ...body } = response;
    return NextResponse.json(body, { status });
  }
}
