type DigitalEmployeeRuntimeLogInput = {
  logger?: (...args: unknown[]) => void;
  logContext: string;
  employeeId?: string | null;
  taskId?: string | null;
  memoryId?: string | null;
  runId?: string | null;
  triggerType?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  error: unknown;
};

export function logDigitalEmployeeRuntimeError(input: DigitalEmployeeRuntimeLogInput) {
  const logger = input.logger ?? console.error;
  const payload = Object.fromEntries(
    Object.entries({
      employeeId: input.employeeId,
      taskId: input.taskId,
      memoryId: input.memoryId,
      runId: input.runId,
      triggerType: input.triggerType,
      errorCode: input.errorCode,
      errorMessage: input.errorMessage,
    }).filter(([, value]) => value != null)
  );

  logger(`[digital-employees] ${input.logContext}:`, payload, input.error);
}
