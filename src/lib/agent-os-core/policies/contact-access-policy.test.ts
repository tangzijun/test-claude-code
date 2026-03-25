import { describe, expect, it } from "bun:test";
import { enforceContactAccessPolicy } from "@/lib/agent-os-core/policies/contact-access-policy";

describe("agent-os-core contact access policy", () => {
  it("blocks targeting other contacts when target_other_contacts is missing", () => {
    const result = enforceContactAccessPolicy({
      currentContact: {
        id: "contact_me",
        name: "Alice",
        status: "active",
        permissions: ["chat_use_self", "task_create_self"],
      },
      intent: {
        type: "task_create",
        goal: "send summary to Bob",
      },
      resolvedContacts: {
        resolutionStatus: "resolved",
        targets: [{ id: "contact:bob", name: "Bob" }],
      },
    });

    expect(result).toEqual({
      allowed: false,
      runStatus: "blocked",
      truthState: "incomplete",
      reasonCode: "contact_target_forbidden",
    });
  });

  it("allows targeting other contacts when target_other_contacts is present", () => {
    const result = enforceContactAccessPolicy({
      currentContact: {
        id: "contact_me",
        name: "Alice",
        status: "active",
        permissions: [
          "chat_use_self",
          "task_create_self",
          "target_other_contacts",
        ],
      },
      intent: {
        type: "task_create",
        goal: "send summary to Bob",
      },
      resolvedContacts: {
        resolutionStatus: "resolved",
        targets: [{ id: "contact:bob", name: "Bob" }],
      },
    });

    expect(result).toEqual({ allowed: true });
  });

  it("does not require view_other_contacts for execution authorization", () => {
    const result = enforceContactAccessPolicy({
      currentContact: {
        id: "contact_me",
        name: "Alice",
        status: "active",
        permissions: [
          "chat_use_self",
          "task_create_self",
          "target_other_contacts",
        ],
      },
      intent: {
        type: "task_create",
        goal: "send summary to TeamLead",
      },
      resolvedContacts: {
        resolutionStatus: "ambiguous",
        targets: [
          { id: "contact:teamlead:1", name: "TeamLead" },
          { id: "contact:teamlead:2", name: "TeamLead" },
        ],
      },
    });

    expect(result).toEqual({
      allowed: false,
      runStatus: "awaiting_clarification",
      truthState: "incomplete",
      reasonCode: "target_contact_ambiguous",
    });
  });
});
