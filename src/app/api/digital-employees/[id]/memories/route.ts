import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import {
  invalidateDigitalEmployeeMemory,
  reactivateDigitalEmployeeMemory,
} from "@/lib/digital-employees/service";
import { mapDigitalEmployeeMemoryGovernanceError } from "@/lib/digital-employees/runtime-route-contracts";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function PATCH(req: Request, context: RouteContext) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const memoryId = typeof body?.memoryId === "string" ? body.memoryId : null;
  const hasAction = typeof body?.action === "string";

  if (!memoryId) {
    return NextResponse.json({ error: "memoryId is required" }, { status: 400 });
  }

  if (hasAction && body.action !== "reactivate") {
    return NextResponse.json({ error: "invalid memory action" }, { status: 400 });
  }

  try {
    const memory =
      body?.action === "reactivate"
        ? await reactivateDigitalEmployeeMemory({
            userId: user.id,
            employeeId: id,
            memoryId,
          })
        : await invalidateDigitalEmployeeMemory({
            userId: user.id,
            employeeId: id,
            memoryId,
          });

    return NextResponse.json({ memory });
  } catch (error) {
    const response = mapDigitalEmployeeMemoryGovernanceError(error);
    const { status, ...body } = response;
    return NextResponse.json(body, { status });
  }
}
