import type { TaskStatus } from "@/lib/digital-employees/types";
import {
  getDigitalEmployeeErrorMessage,
  isDigitalEmployeeError,
} from "@/lib/digital-employees/errors";

export type DigitalEmployeeSchedulerResult = {
  taskId: string;
  employeeId: string;
  runId: string | null;
  nextRunAt: string | null;
  status: TaskStatus;
  executionStatus: "completed" | "failed";
};

export function buildDigitalEmployeeSchedulerResponse(
  results: DigitalEmployeeSchedulerResult[],
  now: Date
) {
  const completedCount = results.filter(
    (result) => result.executionStatus === "completed"
  ).length;
  const failedCount = results.filter(
    (result) => result.executionStatus === "failed"
  ).length;
  const hasFailures = failedCount > 0;
  const statusCounts = results.reduce<Record<TaskStatus, number>>(
    (counts, result) => {
      counts[result.status] = (counts[result.status] ?? 0) + 1;
      return counts;
    },
    {
      draft: 0,
      active: 0,
      paused: 0,
      blocked: 0,
      completed: 0,
      archived: 0,
    }
  );

  return {
    status: hasFailures ? 207 : 200,
    body: {
      ok: true as const,
      count: results.length,
      completedCount,
      failedCount,
      statusCounts: Object.fromEntries(
        Object.entries(statusCounts).filter(([, count]) => count > 0)
      ),
      hasFailures,
      results,
      timestamp: now.toISOString(),
    },
  };
}

function normalizeDigitalEmployeeRouteErrorMessage(status: number, message: string) {
  if (status === 403) {
    return "Forbidden";
  }

  if (status === 404) {
    return "Not found";
  }

  return message;
}

function buildDigitalEmployeeRouteErrorDetails(error: unknown, status: number) {
  if (!isDigitalEmployeeError(error) || status < 500) {
    return {};
  }

  return typeof error.details?.runId === "string"
    ? { runId: error.details.runId }
    : {};
}

export function mapDigitalEmployeeTaskRunError(error: unknown) {
  const message = getDigitalEmployeeErrorMessage(error);
  const status =
    isDigitalEmployeeError(error) && error.code === "forbidden"
      ? 403
      : isDigitalEmployeeError(error) && error.code === "not_found"
        ? 404
        : isDigitalEmployeeError(error) &&
            error.code === "task_archived_manual_run_forbidden"
          ? 400
          : isDigitalEmployeeError(error) && error.code === "task_execution_failed"
            ? 500
          : message === "Forbidden"
      ? 403
      : message === "Not found"
        ? 404
        : message === "Archived task cannot be run manually"
          ? 400
          : 500;

  return {
    error: normalizeDigitalEmployeeRouteErrorMessage(status, message),
    ...buildDigitalEmployeeRouteErrorDetails(error, status),
    status,
  };
}

export function mapDigitalEmployeeChatError(error: unknown) {
  const message = getDigitalEmployeeErrorMessage(error);
  const status =
    isDigitalEmployeeError(error) && error.code === "forbidden"
      ? 403
      : isDigitalEmployeeError(error) && error.code === "not_found"
        ? 404
        : isDigitalEmployeeError(error) && error.code === "runtime_execution_failed"
          ? 500
        : message === "Forbidden"
          ? 403
        : message === "Not found"
          ? 404
        : message === "Digital employee admin permission required"
          ? 403
          : 500;

  return {
    error: normalizeDigitalEmployeeRouteErrorMessage(status, message),
    ...buildDigitalEmployeeRouteErrorDetails(error, status),
    status,
  };
}

export function mapDigitalEmployeeDetailError(error: unknown) {
  const normalizedMessage = getDigitalEmployeeErrorMessage(error);
  const status =
    isDigitalEmployeeError(error) && error.code === "forbidden"
      ? 403
      : isDigitalEmployeeError(error) && error.code === "not_found"
        ? 404
        : normalizedMessage === "Forbidden"
          ? 403
          : normalizedMessage === "Not found"
            ? 404
            : 500;

  return {
    error: normalizeDigitalEmployeeRouteErrorMessage(status, normalizedMessage),
    ...buildDigitalEmployeeRouteErrorDetails(error, status),
    status,
  };
}

export function mapDigitalEmployeeTaskCreateError(message: unknown) {
  const normalizedMessage = getDigitalEmployeeErrorMessage(message);
  const status =
    isDigitalEmployeeError(message) && message.code === "forbidden"
      ? 403
      : isDigitalEmployeeError(message) && message.code === "not_found"
        ? 404
      : normalizedMessage === "Forbidden"
        ? 403
        : normalizedMessage === "Not found"
          ? 404
        : 500;

  return {
    error: normalizeDigitalEmployeeRouteErrorMessage(status, normalizedMessage),
    ...buildDigitalEmployeeRouteErrorDetails(message, status),
    status,
  };
}

export function mapDigitalEmployeeTaskGovernanceError(error: unknown) {
  const message = getDigitalEmployeeErrorMessage(error);
  const status =
    isDigitalEmployeeError(error) && error.code === "forbidden"
      ? 403
      : isDigitalEmployeeError(error) && error.code === "not_found"
        ? 404
        : isDigitalEmployeeError(error) &&
            (error.code === "task_schedule_edit_forbidden" ||
              error.code === "task_action_not_allowed" ||
              error.code === "invalid_task_schedule_expression")
          ? 400
          : message === "Forbidden"
      ? 403
      : message === "Not found"
        ? 404
        : message === "Task schedule cannot be edited" ||
            message === "Task action is not allowed" ||
            message === "Invalid task schedule expression"
          ? 400
          : 500;

  return {
    error: normalizeDigitalEmployeeRouteErrorMessage(status, message),
    ...buildDigitalEmployeeRouteErrorDetails(error, status),
    status,
  };
}

export function mapDigitalEmployeeMemoryGovernanceError(error: unknown) {
  const message = getDigitalEmployeeErrorMessage(error);
  const status =
    isDigitalEmployeeError(error) && error.code === "forbidden"
      ? 403
      : isDigitalEmployeeError(error) && error.code === "not_found"
        ? 404
      : isDigitalEmployeeError(error) &&
            (error.code === "memory_already_invalidated" ||
              error.code === "memory_already_active")
          ? 409
          : message === "Forbidden"
      ? 403
      : message === "Not found"
        ? 404
      : message === "Memory already invalidated" ||
            message === "Memory is already invalidated" ||
            message === "Memory already active" ||
            message === "Memory is already active"
          ? 409
          : 500;

  return {
    error: normalizeDigitalEmployeeRouteErrorMessage(status, message),
    ...buildDigitalEmployeeRouteErrorDetails(error, status),
    status,
  };
}
