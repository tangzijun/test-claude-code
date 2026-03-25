import type { DigitalEmployeeRun, DigitalEmployeeRunAudit } from "@/lib/digital-employees/types";

export function createRunRecord(input: {
  employeeId: string;
  triggerType: DigitalEmployeeRun["triggerType"];
  intentType: string;
  triggeredBy: string | null;
  inputSummary: string | null;
  now?: Date;
}): DigitalEmployeeRun {
  const now = input.now ?? new Date();

  return {
    id: crypto.randomUUID(),
    employeeId: input.employeeId,
    taskId: null,
    triggerType: input.triggerType,
    status: "received",
    truthState: "已理解",
    intentType: input.intentType,
    draftType: null,
    inputSummary: input.inputSummary,
    resultSummary: null,
    resultPayload: null,
    errorCode: null,
    errorMessage: null,
    triggeredBy: input.triggeredBy,
    startedAt: now,
    finishedAt: null,
    createdAt: now,
  };
}

export function createRunAuditEvent(input: {
  runId: string;
  employeeId: string;
  eventType: string;
  payload: Record<string, unknown> | null;
  createdBy: string | null;
  createdAt?: Date;
}): DigitalEmployeeRunAudit {
  return {
    id: crypto.randomUUID(),
    runId: input.runId,
    employeeId: input.employeeId,
    eventType: input.eventType,
    payload: input.payload,
    createdBy: input.createdBy,
    createdAt: input.createdAt ?? new Date(),
  };
}
