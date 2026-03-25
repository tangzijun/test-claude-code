import type { AgentOsManagementListPageInfo } from "../contracts/common";

export type AgentRunListItemReadModel = {
  id: string;
  status: string;
  truthState: string;
  reasonCode: string | null;
  contactName: string | null;
  taskTitle: string | null;
  createdAt: Date;
};

export type AgentRunDetailsReadModel = {
  id: string;
  outcome: {
    truthState: string;
    reasonCode: string | null;
    summary: string | null;
  };
  execution: {
    status: string;
    summaryCode: string | null;
  };
  memory: {
    suggestions: Array<{
      scope: string;
      summary: string;
      contactId?: string | null;
    }>;
  };
  audit: {
    events: Array<{
      code: string;
      summary: string | null;
      createdAt?: Date;
    }>;
  };
};

export type AgentRunsPageReadModel = {
  items: AgentRunListItemReadModel[];
  selected: AgentRunDetailsReadModel | null;
  pageInfo: AgentOsManagementListPageInfo;
};
