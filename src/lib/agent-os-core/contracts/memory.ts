import type { MemoryScopeCode } from "./state-codes";

export type MemorySnapshot = {
  id: string;
  scope: MemoryScopeCode;
  contactId?: string | null;
  summary: string;
  sourceType: string;
  createdAt: string;
};

export type MemorySuggestion = {
  scope: MemoryScopeCode;
  contactId?: string | null;
  summary: string;
  reasonCode: string;
};
