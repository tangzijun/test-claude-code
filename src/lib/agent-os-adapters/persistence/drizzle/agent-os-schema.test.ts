import { describe, expect, it } from "bun:test";
import {
  agentOsApiKeys,
  agentOsAdmins,
  agentOsMessages,
  agentOsContacts,
  agentOsConversations,
  agentOsIntegrationTools,
  agentOsIntegrations,
  agentOsMemories,
  agentOsPersonas,
  agentOsRunAudits,
  agentOsRuns,
  agentOsTasks,
  agentOsToolBindings,
  agentOsAgents,
} from "@/lib/agent-os-adapters/persistence/drizzle/agent-os-schema";
import { getTableConfig } from "drizzle-orm/mysql-core";

describe("agent os schema", () => {
  it("uses isolated agent_os_* physical table names", () => {
    expect(agentOsAgents[Symbol.for("drizzle:Name")]).toBe("agent_os_agents");
    expect(agentOsApiKeys[Symbol.for("drizzle:Name")]).toBe("agent_os_api_keys");
    expect(agentOsContacts[Symbol.for("drizzle:Name")]).toBe("agent_os_contacts");
    expect(agentOsConversations[Symbol.for("drizzle:Name")]).toBe(
      "agent_os_conversations"
    );
    expect(agentOsPersonas[Symbol.for("drizzle:Name")]).toBe("agent_os_personas");
    expect(agentOsAdmins[Symbol.for("drizzle:Name")]).toBe("agent_os_admins");
    expect(agentOsTasks[Symbol.for("drizzle:Name")]).toBe("agent_os_tasks");
    expect(agentOsRuns[Symbol.for("drizzle:Name")]).toBe("agent_os_runs");
    expect(agentOsRunAudits[Symbol.for("drizzle:Name")]).toBe(
      "agent_os_run_audits"
    );
    expect(agentOsMemories[Symbol.for("drizzle:Name")]).toBe("agent_os_memories");
    expect(agentOsMessages[Symbol.for("drizzle:Name")]).toBe("agent_os_messages");
    expect(agentOsIntegrations[Symbol.for("drizzle:Name")]).toBe(
      "agent_os_integrations"
    );
    expect(agentOsIntegrationTools[Symbol.for("drizzle:Name")]).toBe(
      "agent_os_integration_tools"
    );
    expect(agentOsToolBindings[Symbol.for("drizzle:Name")]).toBe(
      "agent_os_tool_bindings"
    );
  });

  it("keeps managed integrations fully agent-scoped", () => {
    const integrationFks = getTableConfig(agentOsIntegrations).foreignKeys.map(
      (foreignKey) => foreignKey.getName()
    );
    const integrationToolFks = getTableConfig(agentOsIntegrationTools).foreignKeys.map(
      (foreignKey) => foreignKey.getName()
    );
    const toolBindingFks = getTableConfig(agentOsToolBindings).foreignKeys.map(
      (foreignKey) => foreignKey.getName()
    );
    const integrationColumns = getTableConfig(agentOsIntegrations).columns.map(
      (column) => column.name
    );
    const integrationToolColumns = getTableConfig(agentOsIntegrationTools).columns.map(
      (column) => column.name
    );
    const toolBindingColumns = getTableConfig(agentOsToolBindings).columns.map(
      (column) => column.name
    );

    expect(integrationFks.length).toBeGreaterThanOrEqual(1);
    expect(integrationToolFks.length).toBeGreaterThanOrEqual(1);
    expect(toolBindingFks.length).toBeGreaterThanOrEqual(2);
    expect(integrationToolFks).toContain("aos_int_tools_integration_fk");
    expect(toolBindingFks).toContain("aos_tool_bindings_integration_fk");
    expect(toolBindingFks).toContain("aos_tool_bindings_tool_fk");
    expect(integrationToolFks.every((foreignKey) => foreignKey.length <= 64)).toBe(true);
    expect(toolBindingFks.every((foreignKey) => foreignKey.length <= 64)).toBe(true);

    expect(integrationColumns).not.toContain("org_id");
    expect(toolBindingColumns).not.toContain("org_id");
    expect(toolBindingColumns).not.toContain("installation_id");
    expect(integrationToolColumns).toContain("raw_descriptor");
  });

  it("uses machine-readable truth state defaults in runs", () => {
    const truthStateColumn = getTableConfig(agentOsRuns).columns.find(
      (column) => column.name === "truth_state"
    );

    expect(truthStateColumn?.default).toBe("understood");
  });

  it("uses agentId as the logical schema key for agent-owned records", () => {
    const contactColumns = Object.keys(agentOsContacts);
    const runColumns = Object.keys(agentOsRuns);

    expect(contactColumns).toContain("agentId");
    expect(contactColumns).not.toContain("employeeId");
    expect(runColumns).toContain("agentId");
    expect(runColumns).not.toContain("employeeId");
  });

  it("uses agent_id as the physical column name for agent-owned records", () => {
    const contactColumnNames = getTableConfig(agentOsContacts).columns.map(
      (column) => column.name
    );
    const runColumnNames = getTableConfig(agentOsRuns).columns.map(
      (column) => column.name
    );

    expect(contactColumnNames).toContain("agent_id");
    expect(contactColumnNames).not.toContain("employee_id");
    expect(runColumnNames).toContain("agent_id");
    expect(runColumnNames).not.toContain("employee_id");
  });
});
