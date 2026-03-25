import type { AgentOsManagementListPageInfo } from "../contracts/common";

export type AgentTaskListItemReadModel = {
  id: string;
  title: string;
  status: string;
  targetContactName: string | null;
  lastRunAt: Date | null;
  lastRunSummary: string | null;
};

export type AgentTaskDetailsReadModel = {
  id: string;
  title: string;
  status: string;
  targetContactName: string | null;
  description: string | null;
};

export type AgentTasksPageReadModel = {
  items: AgentTaskListItemReadModel[];
  selected: AgentTaskDetailsReadModel | null;
  pageInfo: AgentOsManagementListPageInfo;
};
