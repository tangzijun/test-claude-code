export type RuntimeInputRouteParams = {
  employeeId: string;
  actorUserId: string | null;
  source: "chat" | "task" | "event" | "manual";
  message: string;
};

export type RuntimeRequest = {
  employeeId: string;
  actorUserId: string | null;
  triggerType: "conversation" | "task" | "event";
  message: {
    content: string;
    triggerType: "conversation" | "task" | "event";
  };
};

export function routeDigitalEmployeeInput(
  params: RuntimeInputRouteParams
): RuntimeRequest {
  const triggerType =
    params.source === "chat"
      ? "conversation"
      : params.source === "task"
        ? "task"
        : "event";

  return {
    employeeId: params.employeeId,
    actorUserId: params.actorUserId,
    triggerType,
    message: {
      content: params.message,
      triggerType,
    },
  };
}
