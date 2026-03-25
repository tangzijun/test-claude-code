import type { AgentOsManagementListPageInfo } from "../contracts/common";

export type AgentApiKeyListItemReadModel = {
  id: string;
  name: string;
  status: string;
  keyPrefix: string;
  lastUsedAt: Date | null;
  createdAt: Date;
};

export type AgentApiKeysPageReadModel = {
  items: AgentApiKeyListItemReadModel[];
  pageInfo: AgentOsManagementListPageInfo;
};
