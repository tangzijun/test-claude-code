export type TaskSnapshot = {
  id: string;
  goal: string;
  status: "active" | "paused" | "completed";
  schedule?: string | null;
  targetContactId?: string | null;
};

export type TaskDraft = {
  goal: string;
  schedule?: string | null;
  targetContactId?: string | null;
  requiredToolCapabilityCodes: string[];
};
