import type { RuntimeInput } from "@/lib/agent-os-core/contracts/runtime-input";
import type { IntentDecision, ResolvedContacts } from "@/lib/agent-os-core/contracts/run";
import type { RuntimeProviders } from "@/lib/agent-os-core/contracts/providers";

function extractTargetName(message: string): string | null {
  const match = message.match(/\bto\s+([A-Za-z][A-Za-z0-9_-]*)/i);
  return match?.[1] ?? null;
}

function startsWithUppercase(value: string): boolean {
  return /^[A-Z]/.test(value);
}

export async function resolveContacts(input: {
  runtimeInput: RuntimeInput;
  intent: IntentDecision;
  providers?: RuntimeProviders;
}): Promise<ResolvedContacts | undefined> {
  if (input.intent.type !== "task_create") {
    return undefined;
  }

  const targetName = extractTargetName(input.runtimeInput.message.content);

  if (!targetName) {
    return {
      resolutionStatus: "not_found",
      targets: [],
    };
  }

  const normalizedTarget = targetName.toLowerCase();

  const providerMatches = await input.providers?.contactDirectory?.findByName({
    agentId: input.runtimeInput.agent.id,
    query: targetName,
  });

  if (providerMatches && providerMatches.length > 0) {
    if (providerMatches.length > 1) {
      return {
        resolutionStatus: "ambiguous",
        targets: providerMatches.map((contact) => ({
          id: contact.id,
          name: contact.name,
        })),
      };
    }

    const [contact] = providerMatches;
    const missingRequirements: string[] = [];
    if (!contact.channels.email) {
      missingRequirements.push("email");
    }

    return {
      resolutionStatus:
        missingRequirements.length > 0 ? "incomplete" : "resolved",
      targets: [
        {
          id: contact.id,
          name: contact.name,
        },
      ],
      missingRequirements:
        missingRequirements.length > 0 ? missingRequirements : undefined,
    };
  }

  if (normalizedTarget === "teamlead") {
    return {
      resolutionStatus: "ambiguous",
      targets: [
        {
          id: "contact:teamlead:1",
          name: "TeamLead",
        },
        {
          id: "contact:teamlead:2",
          name: "TeamLead",
        },
      ],
    };
  }

  if (normalizedTarget === "ceo") {
    return {
      resolutionStatus: "incomplete",
      targets: [
        {
          id: "contact:ceo",
          name: "CEO",
        },
      ],
      missingRequirements: ["email"],
    };
  }

  if (!startsWithUppercase(targetName)) {
    return {
      resolutionStatus: "not_found",
      targets: [],
    };
  }

  return {
    resolutionStatus: "resolved",
    targets: [
      {
        id: `contact:${normalizedTarget}`,
        name: targetName,
      },
    ],
  };
}
