import { describe, expect, it } from "bun:test";
import * as readModels from "@/lib/agent-os-management-application/read-models";
import type {
  AgentApiKeysPageReadModel,
  AgentContactsPageReadModel,
  AgentIntegrationDetailsReadModel,
  AgentIntegrationsPageReadModel,
  AgentRunDetailsReadModel,
  AgentRunsPageReadModel,
  AgentSettingsReadModel,
  AgentSummaryCardReadModel,
  AgentTasksPageReadModel,
  AgentWorkspaceShellReadModel,
} from "@/lib/agent-os-management-application/read-models";

describe("agent-os-management-application read models", () => {
  it("represent the first management console pages", () => {
    expect(readModels).toHaveProperty("createAgentWorkspaceShellNavigation");

    const _agentListItem: AgentSummaryCardReadModel = {
      id: "agent_1",
      name: "Operations Assistant",
      summary: "Handles daily summaries",
      status: "active",
      contactCount: 24,
      taskCount: 3,
      lastActivityAt: new Date("2026-03-26T00:00:00.000Z"),
    };

    const _workspaceShell: AgentWorkspaceShellReadModel = {
      agent: {
        id: "agent_1",
        name: "Operations Assistant",
        summary: "Handles daily summaries",
        status: "active",
      },
      navigation: {
        contacts: true,
        tasks: true,
        runs: true,
        integrations: true,
        apiKeys: true,
        settings: true,
      },
      capabilities: {
        canEdit: true,
        canManageApiKeys: true,
      },
    };

    const _contactsPage: AgentContactsPageReadModel = {
      items: [],
      selected: null,
      pageInfo: {
        total: 0,
        limit: 20,
        offset: 0,
      },
    };

    const _tasksPage: AgentTasksPageReadModel = {
      items: [],
      selected: null,
      pageInfo: {
        total: 0,
        limit: 20,
        offset: 0,
      },
    };

    const _runsPage: AgentRunsPageReadModel = {
      items: [],
      selected: null,
      pageInfo: {
        total: 0,
        limit: 20,
        offset: 0,
      },
    };

    const _runDetails: AgentRunDetailsReadModel = {
      id: "run_1",
      outcome: {
        truthState: "understood",
        reasonCode: "understood",
        summary: null,
      },
      execution: {
        status: "completed",
        summaryCode: "task_created",
      },
      memory: {
        suggestions: [],
      },
      audit: {
        events: [],
      },
    };

    const _settings: AgentSettingsReadModel = {
      agentId: "agent_1",
      name: "Operations Assistant",
      summary: "Handles daily summaries",
      status: "active",
      persona: {
        identity: "Operations Assistant",
        responsibilities: ["Track updates"],
        rulesSummary: "Be concise.",
      },
    };

    const _apiKeys: AgentApiKeysPageReadModel = {
      items: [],
      pageInfo: {
        total: 0,
        limit: 20,
        offset: 0,
      },
    };

    const _integrations: AgentIntegrationsPageReadModel = {
      items: [],
      selected: null,
      pageInfo: {
        total: 0,
        limit: 20,
        offset: 0,
      },
    };

    const _integrationDetails: AgentIntegrationDetailsReadModel = {
      id: "integration_1",
      integrationKey: "slack",
      status: "active",
      installationState: "ready",
      healthState: "ok",
      tools: [],
    };

    expect(_agentListItem.contactCount).toBe(24);
    expect(_workspaceShell.navigation.contacts).toBe(true);
    expect(_contactsPage.items).toEqual([]);
    expect(_tasksPage.items).toEqual([]);
    expect(_runsPage.items).toEqual([]);
    expect(_runDetails.execution.status).toBe("completed");
    expect(_settings.persona.identity).toBe("Operations Assistant");
    expect(_apiKeys.items).toEqual([]);
    expect(_integrations.items).toEqual([]);
    expect(_integrationDetails.integrationKey).toBe("slack");
  });
});
