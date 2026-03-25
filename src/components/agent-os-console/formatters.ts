import { format } from "date-fns";

export function formatAgentOsDateTime(value: Date | null) {
  if (!value) {
    return "暂无";
  }

  return format(value, "yyyy-MM-dd HH:mm");
}
