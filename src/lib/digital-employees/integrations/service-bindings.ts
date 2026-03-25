import { and, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  digitalEmployees,
  digitalEmployeeServiceBindings,
} from "@/lib/db/schema";

export type DigitalEmployeeServiceBindingStatus = "enabled" | "disabled";

type DigitalEmployeeServiceBindingRow = {
  id: string;
  employeeId: string;
  orgId: string;
  integrationKey: string;
  status: string;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function normalizeDigitalEmployeeServiceBindingRow(
  row: DigitalEmployeeServiceBindingRow
) {
  return {
    id: row.id,
    employeeId: row.employeeId,
    orgId: row.orgId,
    integrationKey: row.integrationKey,
    status: row.status as DigitalEmployeeServiceBindingStatus,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listDigitalEmployeeServiceBindings(input: {
  employeeId: string;
  orgId: string;
}) {
  const rows = await db
    .select()
    .from(digitalEmployeeServiceBindings)
    .where(
      and(
        eq(digitalEmployeeServiceBindings.employeeId, input.employeeId),
        eq(digitalEmployeeServiceBindings.orgId, input.orgId)
      )
    )
    .orderBy(desc(digitalEmployeeServiceBindings.updatedAt));

  return rows.map((row) =>
    normalizeDigitalEmployeeServiceBindingRow(row as DigitalEmployeeServiceBindingRow)
  );
}

export async function saveDigitalEmployeeServiceBinding(input: {
  employeeId: string;
  orgId: string;
  integrationKey: string;
  status: DigitalEmployeeServiceBindingStatus;
  createdBy: string | null;
}) {
  const [employee] = await db
    .select({ id: digitalEmployees.id })
    .from(digitalEmployees)
    .where(
      and(
        eq(digitalEmployees.id, input.employeeId),
        eq(digitalEmployees.orgId, input.orgId)
      )
    );

  if (!employee) {
    throw new Error("digital employee does not belong to the target org");
  }

  await db
    .insert(digitalEmployeeServiceBindings)
    .values({
      employeeId: input.employeeId,
      orgId: input.orgId,
      integrationKey: input.integrationKey,
      status: input.status,
      createdBy: input.createdBy,
    })
    .onDuplicateKeyUpdate({
      set: {
        status: input.status,
        updatedAt: new Date(),
      },
    });

  return {
    employeeId: input.employeeId,
    orgId: input.orgId,
    integrationKey: input.integrationKey,
    status: input.status,
  };
}
