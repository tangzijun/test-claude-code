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
} from "drizzle-orm/mysql-core";

const userRef = mysqlTable("user", {
  id: varchar("id", { length: 36 }).primaryKey(),
});

const orgsRef = mysqlTable("invite_codes", {
  id: varchar("id", { length: 36 }).primaryKey(),
});

const integrationInstallationsRef = mysqlTable("integration_installations", {
  id: varchar("id", { length: 36 }).primaryKey(),
});

export const digitalEmployees = mysqlTable("digital_employees", {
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
}, (t) => [index("idx_digital_employees_org_status").on(t.orgId, t.status)]);

export const agentApiKeys = mysqlTable("agent_api_keys", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: varchar("agent_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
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
  index("idx_agent_api_keys_agent_status").on(t.agentId, t.status),
  index("idx_agent_api_keys_prefix").on(t.keyPrefix),
  unique().on(t.keyHash),
]);

export const digitalEmployeeContacts = mysqlTable("digital_employee_contacts", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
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
  index("idx_digital_employee_contacts_agent_status").on(t.employeeId, t.status),
]);

export const digitalEmployeeConversations = mysqlTable("digital_employee_conversations", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
  contactId: varchar("contact_id", { length: 36 })
    .references(() => digitalEmployeeContacts.id, { onDelete: "cascade" })
    .notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_digital_employee_conversations_agent_contact").on(t.employeeId, t.contactId),
]);

export const digitalEmployeePersonas = mysqlTable("digital_employee_personas", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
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
  index("idx_digital_employee_personas_agent_current").on(
    t.employeeId,
    t.isCurrent
  ),
]);

export const digitalEmployeeAdmins = mysqlTable("digital_employee_admins", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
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
}, (t) => [unique().on(t.employeeId, t.userId)]);

export const digitalEmployeeTasks = mysqlTable("digital_employee_tasks", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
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
  index("idx_digital_employee_tasks_agent_status").on(t.employeeId, t.status),
  index("idx_digital_employee_tasks_next_run").on(t.status, t.nextRunAt),
]);

export const digitalEmployeeRuns = mysqlTable("digital_employee_runs", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
  contactId: varchar("contact_id", { length: 36 }).references(
    () => digitalEmployeeContacts.id,
    { onDelete: "set null" }
  ),
  taskId: varchar("task_id", { length: 36 }).references(() => digitalEmployeeTasks.id, {
    onDelete: "set null",
  }),
  triggerType: varchar("trigger_type", { length: 30 }).notNull(),
  status: varchar("status", { length: 30 }).notNull().default("received"),
  truthState: varchar("truth_state", { length: 30 }).notNull().default("已理解"),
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
  index("idx_digital_employee_runs_agent_created").on(t.employeeId, t.createdAt),
  index("idx_digital_employee_runs_contact_created").on(t.contactId, t.createdAt),
  index("idx_digital_employee_runs_task_created").on(t.taskId, t.createdAt),
  index("idx_digital_employee_runs_status").on(t.status),
]);

export const digitalEmployeeRunAudits = mysqlTable("digital_employee_run_audits", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  runId: varchar("run_id", { length: 36 })
    .references(() => digitalEmployeeRuns.id, { onDelete: "cascade" })
    .notNull(),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
  eventType: varchar("event_type", { length: 50 }).notNull(),
  payload: json("payload"),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_digital_employee_run_audits_run_created").on(t.runId, t.createdAt),
  index("idx_digital_employee_run_audits_agent_created").on(t.employeeId, t.createdAt),
]);

export const digitalEmployeeMemories = mysqlTable("digital_employee_memories", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
  contactId: varchar("contact_id", { length: 36 }).references(
    () => digitalEmployeeContacts.id,
    { onDelete: "set null" }
  ),
  runId: varchar("run_id", { length: 36 }).references(() => digitalEmployeeRuns.id, {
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
  index("idx_digital_employee_memories_agent_created").on(t.employeeId, t.createdAt),
  index("idx_digital_employee_memories_contact_created").on(t.contactId, t.createdAt),
  index("idx_digital_employee_memories_run_created").on(t.runId, t.createdAt),
]);

export const digitalEmployeeChatMessages = mysqlTable("digital_employee_chat_messages", {
  id: varchar("id", { length: 64 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
  conversationId: varchar("conversation_id", { length: 36 }).references(
    () => digitalEmployeeConversations.id,
    { onDelete: "set null" }
  ),
  contactId: varchar("contact_id", { length: 36 }).references(
    () => digitalEmployeeContacts.id,
    { onDelete: "set null" }
  ),
  runId: varchar("run_id", { length: 36 }).references(() => digitalEmployeeRuns.id, {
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
  index("idx_digital_employee_chat_messages_agent_created").on(t.employeeId, t.createdAt),
  index("idx_digital_employee_chat_messages_conversation_created").on(
    t.conversationId,
    t.createdAt
  ),
  index("idx_digital_employee_chat_messages_contact_created").on(t.contactId, t.createdAt),
  index("idx_digital_employee_chat_messages_run_created").on(t.runId, t.createdAt),
]);

export const digitalEmployeeServiceBindings = mysqlTable("digital_employee_service_bindings", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgsRef.id, { onDelete: "cascade" })
    .notNull(),
  integrationKey: varchar("integration_key", { length: 120 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("disabled"),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  unique().on(t.employeeId, t.integrationKey),
  index("idx_digital_employee_service_bindings_agent").on(t.employeeId, t.status),
  index("idx_digital_employee_service_bindings_org").on(t.orgId, t.integrationKey),
]);

export const digitalEmployeeToolBindings = mysqlTable("digital_employee_tool_bindings", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgsRef.id, { onDelete: "cascade" })
    .notNull(),
  installationId: varchar("installation_id", { length: 36 })
    .references(() => integrationInstallationsRef.id, { onDelete: "cascade" })
    .notNull(),
  toolKey: varchar("tool_key", { length: 160 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("enabled"),
  executionPolicy: varchar("execution_policy", { length: 30 }).notNull(),
  triggerPolicy: varchar("trigger_policy", { length: 30 }).notNull(),
  createdBy: varchar("created_by", { length: 36 }).references(() => userRef.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  unique().on(t.employeeId, t.toolKey),
  index("idx_digital_employee_tool_bindings_agent_status").on(t.employeeId, t.status),
  index("idx_digital_employee_tool_bindings_installation").on(t.installationId),
]);
