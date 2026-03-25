import { createDigitalEmployeeError } from "@/lib/digital-employees/errors";

export function enforceDigitalEmployeePolicy(input: {
  intentType: string;
  requiresAdmin: boolean;
  relationshipToEmployee: "admin" | "member" | "unknown";
}) {
  if (input.requiresAdmin && input.relationshipToEmployee !== "admin") {
    throw createDigitalEmployeeError(
      "forbidden",
      "Digital employee admin permission required"
    );
  }

  return {
    allowed: true,
  };
}
