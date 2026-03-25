export type PersonaSnapshot = {
  identity: string;
  responsibilities: string[];
  focusAreas: string[];
  rulesSummary?: string | null;
  memoryPreferences?: {
    retain?: string[];
    avoid?: string[];
  };
};
