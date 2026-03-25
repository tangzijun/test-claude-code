import { describe, expect, it } from "bun:test";
import {
  agentApiKeys,
  digitalEmployeeContacts,
  digitalEmployeeConversations,
  digitalEmployees,
} from "@/lib/db/schema";

describe("db schema legacy agent os compatibility", () => {
  it("keeps legacy digital employee exports pointing at legacy physical tables", () => {
    expect(digitalEmployees[Symbol.for("drizzle:Name")]).toBe("digital_employees");
    expect(digitalEmployeeContacts[Symbol.for("drizzle:Name")]).toBe(
      "digital_employee_contacts"
    );
    expect(digitalEmployeeConversations[Symbol.for("drizzle:Name")]).toBe(
      "digital_employee_conversations"
    );
    expect(agentApiKeys[Symbol.for("drizzle:Name")]).toBe("agent_api_keys");
  });
});
