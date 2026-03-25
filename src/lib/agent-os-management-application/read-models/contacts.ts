import type { AgentOsManagementListPageInfo } from "../contracts/common";

export type AgentContactListItemReadModel = {
  id: string;
  name: string;
  summary: string | null;
  lastMessagePreview: string | null;
  lastInteractedAt: Date | null;
};

export type AgentContactDetailsReadModel = {
  id: string;
  name: string;
  summary: string | null;
  status: string;
  notes: string | null;
};

export type AgentContactsPageReadModel = {
  items: AgentContactListItemReadModel[];
  selected: AgentContactDetailsReadModel | null;
  pageInfo: AgentOsManagementListPageInfo;
};
