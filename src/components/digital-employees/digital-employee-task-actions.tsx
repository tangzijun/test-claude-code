"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

type DigitalEmployeeTaskAction = "pause" | "resume" | "archive" | "run";

type DigitalEmployeeTaskActionsProps = {
  employeeId: string;
  taskId: string;
  status: string;
  schedule: string;
};

type TaskActionFailureState = {
  message: string;
  failureRunHref: string | null;
};

export function getAvailableTaskActions(status: string): DigitalEmployeeTaskAction[] {
  if (status === "active") {
    return ["run", "pause", "archive"];
  }

  if (status === "blocked") {
    return ["run", "resume", "archive"];
  }

  if (status === "draft") {
    return ["pause", "archive"];
  }

  if (status === "paused") {
    return ["resume", "archive"];
  }

  if (status === "completed") {
    return ["archive"];
  }

  return [];
}

function getActionLabel(action: DigitalEmployeeTaskAction) {
  if (action === "run") return "立即执行";
  if (action === "pause") return "暂停";
  if (action === "resume") return "恢复";
  return "归档";
}

export function getTaskActionSuccessMessage(action: DigitalEmployeeTaskAction) {
  if (action === "run") return "长期任务已手动执行";
  if (action === "pause") return "长期任务已暂停";
  if (action === "resume") return "长期任务已恢复";
  return "长期任务已归档";
}

export function getTaskScheduleSuccessMessage(schedule: string) {
  return `任务调度已更新为 ${schedule}`;
}

export function getTaskActionErrorMessage(action: DigitalEmployeeTaskAction) {
  return action === "run" ? "长期任务执行失败" : "任务状态更新失败";
}

export function buildTaskActionFailureState(input: {
  employeeId: string;
  taskId: string;
  action: DigitalEmployeeTaskAction;
  payload: { error?: string; runId?: string } | null;
}): TaskActionFailureState {
  const message = input.payload?.error || getTaskActionErrorMessage(input.action);
  const failureRunHref =
    typeof input.payload?.runId === "string"
      ? `/console/digital-employees/${input.employeeId}/runs?view=attention&attentionKind=failed&taskId=${input.taskId}&focusRun=${input.payload.runId}`
      : null;

  return {
    message,
    failureRunHref,
  };
}

export function DigitalEmployeeTaskActions({
  employeeId,
  taskId,
  status,
  schedule,
}: DigitalEmployeeTaskActionsProps) {
  const router = useRouter();
  const [submittingAction, setSubmittingAction] =
    useState<DigitalEmployeeTaskAction | null>(null);
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [scheduleInput, setScheduleInput] = useState(schedule);
  const [submittingSchedule, setSubmittingSchedule] = useState(false);
  const [error, setError] = useState<TaskActionFailureState | null>(null);

  const actions = getAvailableTaskActions(status);
  if (actions.length === 0) {
    return null;
  }

  async function handleAction(action: DigitalEmployeeTaskAction) {
    setSubmittingAction(action);
    setError(null);

    try {
      const res = await fetch(
        action === "run"
          ? `/api/digital-employees/${employeeId}/runs`
          : `/api/digital-employees/${employeeId}/tasks`,
        {
          method: action === "run" ? "POST" : "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          taskId,
          ...(action === "run" ? {} : { action }),
        }),
        }
      );

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw buildTaskActionFailureState({
          employeeId,
          taskId,
          action,
          payload: data,
        });
      }

      toast.success(getTaskActionSuccessMessage(action));
      router.refresh();
    } catch (actionError) {
      const failureState =
        typeof actionError === "object" &&
        actionError !== null &&
        "message" in actionError
          ? (actionError as TaskActionFailureState)
          : {
              message: "任务操作失败",
              failureRunHref: null,
            };
      setError(failureState);
      toast.error(failureState.message);
      router.refresh();
    } finally {
      setSubmittingAction(null);
    }
  }

  async function handleScheduleSave() {
    setSubmittingSchedule(true);
    setError(null);

    try {
      const res = await fetch(`/api/digital-employees/${employeeId}/tasks`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          taskId,
          schedule: scheduleInput,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw buildTaskActionFailureState({
          employeeId,
          taskId,
          action: "pause",
          payload: {
            error: data?.error || "任务调度更新失败",
            runId: data?.runId,
          },
        });
      }

      setEditingSchedule(false);
      toast.success(getTaskScheduleSuccessMessage(scheduleInput));
      router.refresh();
    } catch (scheduleError) {
      const failureState =
        typeof scheduleError === "object" &&
        scheduleError !== null &&
        "message" in scheduleError
          ? (scheduleError as TaskActionFailureState)
          : {
              message: "任务调度更新失败",
              failureRunHref: null,
            };
      setError(failureState);
      toast.error(failureState.message);
      router.refresh();
    } finally {
      setSubmittingSchedule(false);
    }
  }

  return (
    <div className="mt-4 space-y-3">
      {status !== "archived" && status !== "completed" ? (
        <div className="flex flex-wrap items-center gap-2">
          {editingSchedule ? (
            <>
              <input
                value={scheduleInput}
                onChange={(event) => setScheduleInput(event.target.value)}
                disabled={submittingSchedule || submittingAction !== null}
                placeholder="daily@11:00"
                className="h-9 rounded-lg border px-3 text-sm"
              />
              <button
                type="button"
                onClick={handleScheduleSave}
                disabled={submittingSchedule || submittingAction !== null}
                className="rounded-lg border px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingSchedule ? "保存中..." : "保存调度"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingSchedule(false);
                  setScheduleInput(schedule);
                  setError(null);
                }}
                disabled={submittingSchedule}
                className="rounded-lg border px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60"
              >
                取消
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditingSchedule(true);
                setScheduleInput(schedule);
                setError(null);
              }}
              disabled={submittingAction !== null}
              className="rounded-lg border px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60"
            >
              编辑调度
            </button>
          )}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
      {actions.map((action) => (
        <button
          key={action}
          type="button"
          onClick={() => handleAction(action)}
          disabled={submittingAction !== null}
          className="rounded-lg border px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submittingAction === action ? `${getActionLabel(action)}中...` : getActionLabel(action)}
        </button>
      ))}
      </div>
      {error ? (
        <div className="space-y-1 text-xs text-red-600">
          <p>{error.message}</p>
          {error.failureRunHref ? (
            <a href={error.failureRunHref} className="underline underline-offset-2">
              查看失败运行
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
