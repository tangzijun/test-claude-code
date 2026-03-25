import { and, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  digitalEmployees,
  digitalEmployeeToolBindings,
  integrationInstallations,
} from "@/lib/db/schema";
import { normalizeDigitalEmployeeToolBindingRow } from "@/lib/digital-employees/tool-governance";

export async function listDigitalEmployeeToolBindings(input: {
  employeeId: string;
  orgId: string;
}) {
  const rows = await db
    .select()
    .from(digitalEmployeeToolBindings)
    .where(
      and(
        eq(digitalEmployeeToolBindings.employeeId, input.employeeId),
        eq(digitalEmployeeToolBindings.orgId, input.orgId)
      )
    )
    .orderBy(desc(digitalEmployeeToolBindings.updatedAt));

  return rows.map((row) => normalizeDigitalEmployeeToolBindingRow(row));
}

export async function saveDigitalEmployeeToolBinding(input: {
  employeeId: string;
  orgId: string;
  installationId: string;
  toolKey: string;
  status: "enabled" | "disabled";
  executionPolicy: "draft_only" | "allow_execute";
  triggerPolicy: "admin_only" | "runtime_allowed";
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

  const [installation] = await db
    .select({ id: integrationInstallations.id })
    .from(integrationInstallations)
    .where(
      and(
        eq(integrationInstallations.id, input.installationId),
        eq(integrationInstallations.orgId, input.orgId)
      )
    );

  if (!installation) {
    throw new Error("managed integration installation does not belong to the target org");
  }

  await db
    .insert(digitalEmployeeToolBindings)
    .values({
      employeeId: input.employeeId,
      orgId: input.orgId,
      installationId: input.installationId,
      toolKey: input.toolKey,
      status: input.status,
      executionPolicy: input.executionPolicy,
      triggerPolicy: input.triggerPolicy,
      createdBy: input.createdBy,
    })
    .onDuplicateKeyUpdate({
      set: {
        installationId: input.installationId,
        status: input.status,
        executionPolicy: input.executionPolicy,
        triggerPolicy: input.triggerPolicy,
        updatedAt: new Date(),
      },
    });

  return {
    employeeId: input.employeeId,
    installationId: input.installationId,
    toolKey: input.toolKey,
    status: input.status,
    executionPolicy: input.executionPolicy,
    triggerPolicy: input.triggerPolicy,
  };
}
