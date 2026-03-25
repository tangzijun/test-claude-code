import type {
  DigitalEmployee,
  DigitalEmployeePersona,
} from "@/lib/digital-employees/types";
import type {
  MemoryPromptContext,
  PersonaPromptContext,
  ToolPromptContext,
  UserPromptContext,
} from "@/lib/digital-employees/os-types";

export type RuntimeActorContext = UserPromptContext;

export type RuntimeExecutionContext = {
  employee: DigitalEmployee;
  persona: PersonaPromptContext;
  actor: RuntimeActorContext;
  tools: ToolPromptContext[];
  memory: MemoryPromptContext;
};

export function loadDigitalEmployeeContext(input: {
  employee: DigitalEmployee;
  persona: DigitalEmployeePersona;
  actor: RuntimeActorContext;
  tools: ToolPromptContext[];
  memorySummaries: string[];
}): RuntimeExecutionContext {
  return {
    employee: input.employee,
    persona: {
      id: input.persona.id,
      employeeId: input.persona.employeeId,
      name: input.employee.name,
      identity: input.persona.identity,
      responsibilities: input.persona.responsibilities,
      focusAreas: input.persona.focusAreas,
      communicationStyle: input.persona.communicationStyle,
      adminRules: input.persona.adminRules,
      enabledTools: input.tools.map((tool) => tool.name),
      memoryPreferences: input.persona.memoryPreferences,
    },
    actor: input.actor,
    tools: input.tools,
    memory: {
      summaries: input.memorySummaries,
    },
  };
}
