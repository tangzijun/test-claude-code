import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import {
  getDigitalEmployeeDetail,
  updateDigitalEmployeeDetail,
} from "@/lib/digital-employees/service";
import { mapDigitalEmployeeDetailError } from "@/lib/digital-employees/runtime-route-contracts";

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
    const detail = await getDigitalEmployeeDetail(user.id, id);
    if (!detail) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(detail);
  } catch (error) {
    const response = mapDigitalEmployeeDetailError(error);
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
  const hasName = typeof body?.name === "string" && body.name.trim().length > 0;
  const hasPersonaPatch =
    body?.personaPatch && typeof body.personaPatch === "object" && !Array.isArray(body.personaPatch);

  if (!hasName && !hasPersonaPatch) {
    return NextResponse.json(
      { error: "name or personaPatch is required" },
      { status: 400 }
    );
  }

  try {
    const detail = await updateDigitalEmployeeDetail({
      userId: user.id,
      employeeId: id,
      name: hasName ? body.name : undefined,
      personaPatch: body?.personaPatch,
    });

    return NextResponse.json(detail);
  } catch (error) {
    const response = mapDigitalEmployeeDetailError(error);
    const { status, ...body } = response;
    return NextResponse.json(body, { status });
  }
}
