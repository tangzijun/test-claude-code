import {
  registerDigitalEmployeeAdapterToolExecutor,
  type ExecuteDigitalEmployeeToolInput,
  type ExecuteDigitalEmployeeToolResult,
} from "@/lib/digital-employees/tools/executor";

export type DigitalEmployeeEmailDeliveryInput = {
  employeeId: string;
  taskId: string;
  goal: string;
  targetAudience: string[];
  triggeredBy: string | null;
  triggeredAt: Date;
  executionSource: "scheduler" | "manual";
};

export type DigitalEmployeeEmailDeliveryResult = {
  deliveryId: string;
  channel: "email";
  deliveredAt: string;
};

export type DigitalEmployeeEmailDeliveryAdapter = (
  input: DigitalEmployeeEmailDeliveryInput
) => Promise<DigitalEmployeeEmailDeliveryResult>;

let digitalEmployeeEmailDeliveryAdapter: DigitalEmployeeEmailDeliveryAdapter | null = null;

export function setDigitalEmployeeEmailDeliveryAdapter(
  adapter: DigitalEmployeeEmailDeliveryAdapter
) {
  digitalEmployeeEmailDeliveryAdapter = adapter;
}

export function resetDigitalEmployeeEmailDeliveryAdapter() {
  digitalEmployeeEmailDeliveryAdapter = null;
}

export async function sendDigitalEmployeeEmail(
  input: DigitalEmployeeEmailDeliveryInput
): Promise<DigitalEmployeeEmailDeliveryResult> {
  if (!digitalEmployeeEmailDeliveryAdapter) {
    throw new Error("digital employee email delivery adapter not configured");
  }

  return digitalEmployeeEmailDeliveryAdapter(input);
}

async function executeDigitalEmployeeEmailTool(
  input: ExecuteDigitalEmployeeToolInput
): Promise<ExecuteDigitalEmployeeToolResult> {
  const taskId =
    typeof input.taskId === "string" && input.taskId.length > 0 ? input.taskId : null;
  if (!taskId) {
    throw new Error('digital employee email tool execution requires "taskId"');
  }

  const goal = typeof input.payload.goal === "string" ? input.payload.goal : "";
  const targetAudience = Array.isArray(input.payload.targetAudience)
    ? input.payload.targetAudience.filter(
        (value): value is string => typeof value === "string"
      )
    : [];
  const executionSource =
    input.payload.executionSource === "scheduler" ? "scheduler" : "manual";

  const delivery = await sendDigitalEmployeeEmail({
    employeeId: input.employeeId,
    taskId,
    goal,
    targetAudience,
    triggeredBy: input.triggeredBy,
    triggeredAt: input.triggeredAt,
    executionSource,
  });

  return {
    status: "completed",
    summary: "邮件已发送",
    payload: {
      deliveryChannel: delivery.channel,
      deliveryId: delivery.deliveryId,
      deliveredAt: delivery.deliveredAt,
    },
  };
}

export function registerDigitalEmployeeEmailToolExecutor() {
  registerDigitalEmployeeAdapterToolExecutor("email.send", executeDigitalEmployeeEmailTool);
}

registerDigitalEmployeeEmailToolExecutor();
