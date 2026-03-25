import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth-server";
import {
  canCreateDigitalEmployee,
  createDigitalEmployee,
  listVisibleDigitalEmployees,
} from "@/lib/digital-employees/service";
import {
  mapDigitalEmployeeDetailError,
  mapDigitalEmployeeTaskCreateError,
} from "@/lib/digital-employees/runtime-route-contracts";

export async function GET() {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const list = await listVisibleDigitalEmployees(user.id);
    return NextResponse.json({ list });
  } catch (error) {
    const response = mapDigitalEmployeeDetailError(error);
    const { status, ...body } = response;
    return NextResponse.json(body, { status });
  }
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ability = await canCreateDigitalEmployee(user.id);
  if (!ability.allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const name = body?.name?.trim();
  if (!name) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  try {
    const id = await createDigitalEmployee({
      userId: user.id,
      name,
    });

    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    const response = mapDigitalEmployeeTaskCreateError(error);
    const { status, ...body } = response;
    return NextResponse.json(body, { status });
  }
}
