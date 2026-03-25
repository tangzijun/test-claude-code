import {
  mysqlTable,
  varchar,
  text,
  timestamp,
  int,
  unique,
  json,
  boolean,
  index,
  foreignKey,
} from "drizzle-orm/mysql-core";

const userRef = mysqlTable("user", {
  id: varchar("id", { length: 36 }).primaryKey(),
});

const orgsRef = mysqlTable("orgs", {
  id: varchar("id", { length: 36 }).primaryKey(),
});

export const agentOsAgents = mysqlTable("agent_os_agents", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgsRef.id, { onDelete: "cascade" })
    .notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [index("idx_agent_os_agents_org_status").on(t.orgId, t.status)]);

export const agentOsApiKeys = mysqlTable("agent_os_api_keys", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  keyPrefix: varchar("key_prefix", { length: 32 }).notNull(),
  keyHash: varchar("key_hash", { length: 128 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  lastUsedAt: timestamp("last_used_at", { mode: "date" }),
  expiresAt: timestamp("expires_at", { mode: "date" }),
  revokedAt: timestamp("revoked_at", { mode: "date" }),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_agent_os_api_keys_agent_status").on(t.agentId, t.status),
  index("idx_agent_os_api_keys_prefix").on(t.keyPrefix),
  unique().on(t.keyHash),
]);

export const agentOsContacts = mysqlTable("agent_os_contacts", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  notes: text("notes"),
  metadata: json("metadata"),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_agent_os_contacts_agent_status").on(t.agentId, t.status),
]);

export const agentOsConversations = mysqlTable("agent_os_conversations", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  contactId: varchar("contact_id", { length: 36 })
    .references(() => agentOsContacts.id, { onDelete: "cascade" })
    .notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_agent_os_conversations_agent_contact").on(t.agentId, t.contactId),
]);

export const agentOsPersonas = mysqlTable("agent_os_personas", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  version: int("version").notNull().default(1),
  identity: varchar("identity", { length: 200 }).notNull(),
  responsibilities: json("responsibilities").notNull(),
  focusAreas: json("focus_areas").notNull(),
  communicationStyle: json("communication_style").notNull(),
  adminRules: json("admin_rules").notNull(),
  memoryPreferences: json("memory_preferences").notNull(),
  isCurrent: boolean("is_current").notNull().default(true),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_agent_os_personas_agent_current").on(
    t.agentId,
    t.isCurrent
  ),
]);

export const agentOsAdmins = mysqlTable("agent_os_admins", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  userId: varchar("user_id", { length: 36 })
    .references(() => userRef.id, { onDelete: "cascade" })
    .notNull(),
  capabilities: json("capabilities").notNull(),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [unique().on(t.agentId, t.userId)]);

export const agentOsTasks = mysqlTable("agent_os_tasks", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  taskType: varchar("task_type", { length: 60 }).notNull(),
  goal: text("goal").notNull(),
  scheduleType: varchar("schedule_type", { length: 20 }).notNull(),
  scheduleConfig: json("schedule_config"),
  targetAudience: json("target_audience").notNull(),
  deliveryChannel: varchar("delivery_channel", { length: 30 }).notNull(),
  contentScope: json("content_scope").notNull(),
  toolRequirements: json("tool_requirements").notNull(),
  nextRunAt: timestamp("next_run_at", { mode: "date" }),
  lastRunAt: timestamp("last_run_at", { mode: "date" }),
  lastRunStatus: varchar("last_run_status", { length: 20 }),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  updatedBy: varchar("updated_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_agent_os_tasks_agent_status").on(t.agentId, t.status),
  index("idx_agent_os_tasks_next_run").on(t.status, t.nextRunAt),
]);

export const agentOsRuns = mysqlTable("agent_os_runs", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  contactId: varchar("contact_id", { length: 36 }).references(
    () => agentOsContacts.id,
    { onDelete: "set null" }
  ),
  taskId: varchar("task_id", { length: 36 }).references(() => agentOsTasks.id, {
    onDelete: "set null",
  }),
  triggerType: varchar("trigger_type", { length: 30 }).notNull(),
  status: varchar("status", { length: 30 }).notNull().default("received"),
  truthState: varchar("truth_state", { length: 30 }).notNull().default("understood"),
  intentType: varchar("intent_type", { length: 50 }).notNull(),
  draftType: varchar("draft_type", { length: 40 }),
  inputSummary: text("input_summary"),
  resultSummary: text("result_summary"),
  resultPayload: json("result_payload"),
  errorCode: varchar("error_code", { length: 100 }),
  errorMessage: text("error_message"),
  triggeredBy: varchar("triggered_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  startedAt: timestamp("started_at", { mode: "date" }).notNull(),
  finishedAt: timestamp("finished_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_agent_os_runs_agent_created").on(t.agentId, t.createdAt),
  index("idx_agent_os_runs_contact_created").on(t.contactId, t.createdAt),
  index("idx_agent_os_runs_task_created").on(t.taskId, t.createdAt),
  index("idx_agent_os_runs_status").on(t.status),
]);

export const agentOsRunAudits = mysqlTable("agent_os_run_audits", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  runId: varchar("run_id", { length: 36 })
    .references(() => agentOsRuns.id, { onDelete: "cascade" })
    .notNull(),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  eventType: varchar("event_type", { length: 50 }).notNull(),
  payload: json("payload"),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_agent_os_run_audits_run_created").on(t.runId, t.createdAt),
  index("idx_agent_os_run_audits_agent_created").on(t.agentId, t.createdAt),
]);

export const agentOsMemories = mysqlTable("agent_os_memories", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  contactId: varchar("contact_id", { length: 36 }).references(
    () => agentOsContacts.id,
    { onDelete: "set null" }
  ),
  runId: varchar("run_id", { length: 36 }).references(() => agentOsRuns.id, {
    onDelete: "set null",
  }),
  scope: varchar("scope", { length: 20 }).notNull().default("agent"),
  memoryType: varchar("memory_type", { length: 50 }).notNull(),
  summary: text("summary").notNull(),
  rationale: text("rationale"),
  sourceType: varchar("source_type", { length: 50 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  invalidatedAt: timestamp("invalidated_at", { mode: "date" }),
  invalidatedBy: varchar("invalidated_by", { length: 36 }).references(
    () => userRef.id,
    { onDelete: "set null" }
  ),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_agent_os_memories_agent_created").on(t.agentId, t.createdAt),
  index("idx_agent_os_memories_contact_created").on(t.contactId, t.createdAt),
  index("idx_agent_os_memories_run_created").on(t.runId, t.createdAt),
]);

export const agentOsMessages = mysqlTable("agent_os_messages", {
  id: varchar("id", { length: 64 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  conversationId: varchar("conversation_id", { length: 36 }).references(
    () => agentOsConversations.id,
    { onDelete: "set null" }
  ),
  contactId: varchar("contact_id", { length: 36 }).references(
    () => agentOsContacts.id,
    { onDelete: "set null" }
  ),
  runId: varchar("run_id", { length: 36 }).references(() => agentOsRuns.id, {
    onDelete: "set null",
  }),
  role: varchar("role", { length: 30 }).notNull(),
  messageType: varchar("message_type", { length: 40 }).notNull(),
  title: varchar("title", { length: 200 }),
  content: text("content").notNull(),
  badge: varchar("badge", { length: 40 }),
  emphasis: varchar("emphasis", { length: 20 }),
  details: json("details"),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_agent_os_messages_agent_created").on(t.agentId, t.createdAt),
  index("idx_agent_os_messages_conversation_created").on(
    t.conversationId,
    t.createdAt
  ),
  index("idx_agent_os_messages_contact_created").on(t.contactId, t.createdAt),
  index("idx_agent_os_messages_run_created").on(t.runId, t.createdAt),
]);

export const agentOsIntegrations = mysqlTable("agent_os_integrations", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  integrationKey: varchar("integration_key", { length: 120 }).notNull(),
  providerKind: varchar("provider_kind", { length: 40 }).notNull().default("mcp"),
  installMode: varchar("install_mode", { length: 40 })
    .notNull()
    .default("managed_wrapper"),
  config: json("config"),
  credentialState: json("credential_state"),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  installationState: varchar("installation_state", { length: 30 })
    .notNull()
    .default("not_started"),
  healthState: varchar("health_state", { length: 30 }).notNull().default("unknown"),
  lastError: text("last_error"),
  lastCheckedAt: timestamp("last_checked_at", { mode: "date" }),
  authStateToken: varchar("auth_state_token", { length: 191 }),
  authStartedAt: timestamp("auth_started_at", { mode: "date" }),
  authorizedAt: timestamp("authorized_at", { mode: "date" }),
  installedBy: varchar("installed_by", { length: 36 }).references(
    () => userRef.id,
    { onDelete: "set null" }
  ),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  unique().on(t.agentId, t.integrationKey),
  index("idx_agent_os_integrations_agent_status").on(t.agentId, t.status),
  index("idx_agent_os_integrations_installation").on(
    t.installationState,
    t.healthState
  ),
]);

export const agentOsIntegrationTools = mysqlTable("agent_os_integration_tools", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  integrationId: varchar("integration_id", { length: 36 }).notNull(),
  toolKey: varchar("tool_key", { length: 160 }).notNull(),
  toolName: varchar("tool_name", { length: 160 }).notNull(),
  toolKind: varchar("tool_kind", { length: 60 }).notNull(),
  riskLevel: varchar("risk_level", { length: 30 }).notNull().default("unknown"),
  executionMode: varchar("execution_mode", { length: 40 }).notNull(),
  supportsImmediateExecution: boolean("supports_immediate_execution")
    .notNull()
    .default(false),
  rawDescriptor: json("raw_descriptor"),
  syncedAt: timestamp("synced_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  unique().on(t.integrationId, t.toolKey),
  index("idx_agent_os_integration_tools_integration").on(t.integrationId, t.toolKey),
  foreignKey({
    name: "aos_int_tools_integration_fk",
    columns: [t.integrationId],
    foreignColumns: [agentOsIntegrations.id],
  }).onDelete("cascade"),
]);

export const agentOsToolBindings = mysqlTable("agent_os_tool_bindings", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => agentOsAgents.id, { onDelete: "cascade" })
    .notNull(),
  integrationId: varchar("integration_id", { length: 36 }).notNull(),
  integrationToolId: varchar("integration_tool_id", { length: 36 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("disabled"),
  executionPolicy: varchar("execution_policy", { length: 30 }).notNull(),
  triggerPolicy: varchar("trigger_policy", { length: 30 }).notNull(),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  unique().on(t.agentId, t.integrationToolId),
  index("idx_agent_os_tool_bindings_agent_status").on(t.agentId, t.status),
  index("idx_agent_os_tool_bindings_integration").on(t.integrationId),
  foreignKey({
    name: "aos_tool_bindings_integration_fk",
    columns: [t.integrationId],
    foreignColumns: [agentOsIntegrations.id],
  }).onDelete("cascade"),
  foreignKey({
    name: "aos_tool_bindings_tool_fk",
    columns: [t.integrationToolId],
    foreignColumns: [agentOsIntegrationTools.id],
  }).onDelete("cascade"),
]);
