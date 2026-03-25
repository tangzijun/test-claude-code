export type DigitalEmployeeErrorCode =
  | "forbidden"
  | "not_found"
  | "task_archived_manual_run_forbidden"
  | "task_execution_failed"
  | "runtime_execution_failed"
  | "task_schedule_edit_forbidden"
  | "task_action_not_allowed"
  | "invalid_task_schedule_expression"
  | "memory_already_invalidated"
  | "memory_already_active";

export class DigitalEmployeeError extends Error {
  constructor(
    public readonly code: DigitalEmployeeErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "DigitalEmployeeError";
  }
}

export function createDigitalEmployeeError(
  code: DigitalEmployeeErrorCode,
  message: string,
  details?: Record<string, unknown>
) {
  return new DigitalEmployeeError(code, message, details);
}

export function isDigitalEmployeeError(error: unknown): error is DigitalEmployeeError {
  return error instanceof DigitalEmployeeError;
}

export function getDigitalEmployeeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

export function wrapDigitalEmployeeExecutionError(
  code: Extract<
    DigitalEmployeeErrorCode,
    "task_execution_failed" | "runtime_execution_failed"
  >,
  error: unknown,
  fallbackMessage: string
) {
  if (isDigitalEmployeeError(error)) {
    return error;
  }

  return createDigitalEmployeeError(code, getDigitalEmployeeErrorMessage(error) || fallbackMessage);
}
