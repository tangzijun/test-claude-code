import {
  mysqlTable,
  varchar,
  text,
  timestamp,
  int,
  unique,
  json,
  boolean,
  decimal,
  index,
} from "drizzle-orm/mysql-core";

// ── better-auth core tables ──────────────────────────────────────

export const user = mysqlTable("user", {
  id: varchar("id", { length: 36 }).primaryKey(),
  email: text("email"),
  name: text("name"),
  image: text("image"),
  phoneNumber: text("phone_number"),
  phoneNumberVerified: boolean("phone_number_verified"),
  emailVerified: boolean("email_verified"),
  banned: boolean("banned").notNull().default(false),
  bannedAt: timestamp("banned_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const session = mysqlTable("session", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull(),
  token: varchar("token", { length: 255 }).notNull(),
  expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const account = mysqlTable("account", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { mode: "date" }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { mode: "date" }),
  scope: text("scope"),
  idToken: text("id_token"),
  password: text("password"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const verification = mysqlTable("verification", {
  id: varchar("id", { length: 36 }).primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

// ── application tables ───────────────────────────────────────────

export const skills = mysqlTable("skills", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull(),
  teamId: varchar("team_id", { length: 36 }).references(() => teams.id, {
    onDelete: "cascade",
  }),
  name: text("name").notNull(),
  category: varchar("category", { length: 50 }),
  description: text("description"),
  systemPrompt: text("system_prompt"),
  dirPath: text("dir_path"),
  model: varchar("model", { length: 255 })
    .default("anthropic/claude-haiku-4-5")
    .notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const skillVersions = mysqlTable("skill_versions", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  skillId: varchar("skill_id", { length: 36 })
    .references(() => skills.id, { onDelete: "cascade" })
    .notNull(),
  version: int("version").notNull(),
  name: text("name").notNull(),
  category: varchar("category", { length: 50 }),
  description: text("description"),
  systemPrompt: text("system_prompt"),
  rawSkillMd: text("raw_skill_md"),
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const skillDocuments = mysqlTable("skill_documents", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  skillId: varchar("skill_id", { length: 36 })
    .references(() => skills.id, { onDelete: "cascade" })
    .notNull(),
  fileName: text("file_name").notNull(),
  fileUrl: text("file_url"),
  textUrl: text("text_url"),
  mediaType: varchar("media_type", { length: 255 }),
  fileSize: int("file_size"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const conversations = mysqlTable("conversations", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull(),
  skillId: varchar("skill_id", { length: 36 }).references(() => skills.id, {
    onDelete: "set null",
  }),
  title: text("title"),
  model: varchar("model", { length: 255 }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const conversationSkills = mysqlTable(
  "conversation_skills",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    conversationId: varchar("conversation_id", { length: 36 })
      .references(() => conversations.id, { onDelete: "cascade" })
      .notNull(),
    skillId: varchar("skill_id", { length: 36 })
      .references(() => skills.id, { onDelete: "cascade" })
      .notNull(),
    position: int("position").default(0).notNull(),
    addedAt: timestamp("added_at", { mode: "date" }).defaultNow().notNull(),
  },
  (t) => [unique().on(t.conversationId, t.skillId)]
);

export const messages = mysqlTable("messages", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  conversationId: varchar("conversation_id", { length: 36 })
    .references(() => conversations.id, { onDelete: "cascade" })
    .notNull(),
  role: varchar("role", { length: 50 }).notNull(), // 'user' | 'assistant'
  content: text("content").notNull(),
  model: varchar("model", { length: 255 }),
  promptTokens: int("prompt_tokens"),
  completionTokens: int("completion_tokens"),
  cacheReadTokens: int("cache_read_tokens"),
  cacheWriteTokens: int("cache_write_tokens"),
  reasoningTokens: int("reasoning_tokens"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const aiUsageLogs = mysqlTable("ai_usage_logs", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull(),
  orgId: varchar("org_id", { length: 36 }),
  source: varchar("source", { length: 50 }).notNull(),
  messageId: varchar("message_id", { length: 36 }).references(
    () => messages.id,
    { onDelete: "set null" }
  ),
  conversationId: varchar("conversation_id", { length: 36 }),
  model: varchar("model", { length: 255 }),
  promptTokens: int("prompt_tokens"),
  completionTokens: int("completion_tokens"),
  cacheReadTokens: int("cache_read_tokens"),
  cacheWriteTokens: int("cache_write_tokens"),
  reasoningTokens: int("reasoning_tokens"),
  generationId: varchar("generation_id", { length: 64 }),
  gatewayCost: decimal("gateway_cost", { precision: 16, scale: 8 }),
  marketCost: decimal("market_cost", { precision: 16, scale: 8 }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_user_created").on(t.userId, t.createdAt),
  index("idx_conversation").on(t.conversationId),
  index("idx_message").on(t.messageId),
  index("idx_org").on(t.orgId),
]);

export const chatAttachments = mysqlTable("chat_attachments", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  conversationId: varchar("conversation_id", { length: 36 }).references(
    () => conversations.id,
    { onDelete: "cascade" }
  ),
  messageId: varchar("message_id", { length: 36 }).references(
    () => messages.id,
    { onDelete: "set null" }
  ),
  fileName: text("file_name").notNull(),
  mediaType: varchar("media_type", { length: 255 }).notNull(),
  md5: varchar("md5", { length: 32 }),
  ossUrl: text("oss_url").notNull(),
  textUrl: text("text_url"),
  textCharCount: int("text_char_count"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const sharedConversations = mysqlTable("shared_conversations", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  conversationId: varchar("conversation_id", { length: 36 })
    .references(() => conversations.id, { onDelete: "cascade" })
    .notNull(),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull(),
  selectedMessageIds: json("selected_message_ids").notNull(), // string[] (legacy)
  snapshotMessages: json("snapshot_messages"), // {role,content,createdAt}[]
  shareToken: varchar("share_token", { length: 64 }).unique().notNull(),
  title: text("title"),
  skillName: text("skill_name"),
  model: varchar("model", { length: 255 }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

// ── team tables ──

export const teams = mysqlTable("teams", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  description: text("description"),
  inviteCode: varchar("invite_code", { length: 12 }).unique().notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const teamMembers = mysqlTable(
  "team_members",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    teamId: varchar("team_id", { length: 36 })
      .references(() => teams.id, { onDelete: "cascade" })
      .notNull(),
    userId: varchar("user_id", { length: 36 })
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    role: varchar("role", { length: 20 }).notNull(), // 'owner' | 'admin' | 'member'
    joinedAt: timestamp("joined_at", { mode: "date" }).defaultNow().notNull(),
  },
  (t) => [unique().on(t.teamId, t.userId)]
);

export const systemSettings = mysqlTable("system_settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const ipWhitelist = mysqlTable("ip_whitelist", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ip: varchar("ip", { length: 45 }).notNull().unique(),
  description: text("description"),
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

// ── org tables ──

export const orgs = mysqlTable("orgs", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  maxUsers: int("max_users").notNull().default(20),
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
  industry: varchar("industry", { length: 100 }),
  scale: varchar("scale", { length: 20 }),
});

export const orgMembers = mysqlTable("org_members", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  boundAt: timestamp("bound_at", { mode: "date" }).defaultNow().notNull(),
  role: varchar("role", { length: 20 }).notNull().default("member"),
});

export const admins = mysqlTable("admins", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  canManageOrgs: boolean("can_manage_orgs")
    .notNull()
    .default(false),
  canViewUsageStats: boolean("can_view_usage_stats")
    .notNull()
    .default(false),
  canManageIpWhitelist: boolean("can_manage_ip_whitelist")
    .notNull()
    .default(false),
  canManageUsers: boolean("can_manage_users")
    .notNull()
    .default(false),
  canManageTeams: boolean("can_manage_teams")
    .notNull()
    .default(false),
  canManageSkills: boolean("can_manage_skills")
    .notNull()
    .default(false),
  canViewConversationStats: boolean("can_view_conversation_stats")
    .notNull()
    .default(false),
  canViewUserUsage: boolean("can_view_user_usage")
    .notNull()
    .default(false),
  canManagePlans: boolean("can_manage_plans")
    .notNull()
    .default(false),
  canViewAiUsageLogs: boolean("can_view_ai_usage_logs")
    .notNull()
    .default(false),
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const mcpServers = mysqlTable("mcp_servers", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 36 })
    .references(() => user.id, { onDelete: "cascade" })
    .notNull(),
  teamId: varchar("team_id", { length: 36 }).references(() => teams.id, {
    onDelete: "cascade",
  }),
  name: varchar("name", { length: 255 }).notNull(),
  config: json("config").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

// ── digital employee vNext tables ──

export const digitalEmployees = mysqlTable("digital_employees", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_digital_employees_org_status").on(t.orgId, t.status),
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
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_digital_employee_personas_employee_current").on(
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
    .references(() => user.id, { onDelete: "cascade" })
    .notNull(),
  capabilities: json("capabilities").notNull(),
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  unique().on(t.employeeId, t.userId),
]);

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
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  updatedBy: varchar("updated_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_digital_employee_tasks_employee_status").on(t.employeeId, t.status),
  index("idx_digital_employee_tasks_next_run").on(t.status, t.nextRunAt),
]);

export const digitalEmployeeRuns = mysqlTable("digital_employee_runs", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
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
  triggeredBy: varchar("triggered_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  startedAt: timestamp("started_at", { mode: "date" }).notNull(),
  finishedAt: timestamp("finished_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_digital_employee_runs_employee_created").on(t.employeeId, t.createdAt),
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
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_digital_employee_run_audits_run_created").on(t.runId, t.createdAt),
  index("idx_digital_employee_run_audits_employee_created").on(t.employeeId, t.createdAt),
]);

export const digitalEmployeeMemories = mysqlTable("digital_employee_memories", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
  runId: varchar("run_id", { length: 36 }).references(() => digitalEmployeeRuns.id, {
    onDelete: "set null",
  }),
  memoryType: varchar("memory_type", { length: 50 }).notNull(),
  summary: text("summary").notNull(),
  rationale: text("rationale"),
  sourceType: varchar("source_type", { length: 50 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  invalidatedAt: timestamp("invalidated_at", { mode: "date" }),
  invalidatedBy: varchar("invalidated_by", { length: 36 }).references(
    () => user.id,
    {
      onDelete: "set null",
    }
  ),
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_digital_employee_memories_employee_created").on(t.employeeId, t.createdAt),
  index("idx_digital_employee_memories_run_created").on(t.runId, t.createdAt),
]);

export const digitalEmployeeChatMessages = mysqlTable("digital_employee_chat_messages", {
  id: varchar("id", { length: 64 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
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
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_digital_employee_chat_messages_employee_created").on(t.employeeId, t.createdAt),
  index("idx_digital_employee_chat_messages_run_created").on(t.runId, t.createdAt),
]);

export const integrationInstallations = mysqlTable("integration_installations", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  integrationKey: varchar("integration_key", { length: 120 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  authMode: varchar("auth_mode", { length: 40 }).notNull(),
  config: json("config").notNull(),
  capabilityScope: json("capability_scope").notNull(),
  healthState: varchar("health_state", { length: 30 }).notNull().default("ok"),
  lastError: text("last_error"),
  installedBy: varchar("installed_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  installedAt: timestamp("installed_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  unique().on(t.orgId, t.integrationKey),
  index("idx_integration_installations_org_status").on(t.orgId, t.status),
]);

export const managedIntegrationsCatalog = mysqlTable("managed_integrations_catalog", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  integrationKey: varchar("integration_key", { length: 120 }).notNull().unique(),
  displayName: text("display_name").notNull(),
  description: text("description").notNull(),
  endpoint: text("endpoint").notNull(),
  integrationMode: varchar("integration_mode", { length: 20 }).notNull().default("managed"),
  providerKind: varchar("provider_kind", { length: 20 }).notNull().default("mcp"),
  installExperience: varchar("install_experience", { length: 20 }).notNull().default("guided"),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  categories: json("categories").notNull(),
  toolsSummary: json("tools_summary").notNull(),
  isOfficial: boolean("is_official").notNull().default(false),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_managed_integrations_catalog_status").on(t.status),
]);

export const digitalEmployeeServiceBindings = mysqlTable("digital_employee_service_bindings", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  employeeId: varchar("employee_id", { length: 36 })
    .references(() => digitalEmployees.id, { onDelete: "cascade" })
    .notNull(),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  integrationKey: varchar("integration_key", { length: 120 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("disabled"),
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  unique().on(t.employeeId, t.integrationKey),
  index("idx_digital_employee_service_bindings_employee").on(t.employeeId, t.status),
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
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  installationId: varchar("installation_id", { length: 36 })
    .references(() => integrationInstallations.id, { onDelete: "cascade" })
    .notNull(),
  toolKey: varchar("tool_key", { length: 160 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("enabled"),
  executionPolicy: varchar("execution_policy", { length: 30 }).notNull(),
  triggerPolicy: varchar("trigger_policy", { length: 30 }).notNull(),
  createdBy: varchar("created_by", { length: 36 }).references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  unique().on(t.employeeId, t.toolKey),
  index("idx_digital_employee_tool_bindings_employee_status").on(t.employeeId, t.status),
  index("idx_digital_employee_tool_bindings_installation").on(t.installationId),
]);

// ── billing tables ──

export const plans = mysqlTable("plans", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  monthlyPrice: decimal("monthly_price", { precision: 10, scale: 2 }).notNull(),
  yearlyPrice: decimal("yearly_price", { precision: 10, scale: 2 }).notNull(),
  monthlyQuota: decimal("monthly_quota", { precision: 10, scale: 2 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"), // 'active' | 'archived'
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const orgSubscriptions = mysqlTable("org_subscriptions", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  planId: varchar("plan_id", { length: 36 })
    .references(() => plans.id)
    .notNull(),
  cycle: varchar("cycle", { length: 20 }).notNull(), // 'monthly' | 'yearly'
  startDate: timestamp("start_date", { mode: "date" }).notNull(),
  endDate: timestamp("end_date", { mode: "date" }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("active"), // 'active' | 'expired' | 'cancelled'
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const orgBalance = mysqlTable("org_balance", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  balance: decimal("balance", { precision: 16, scale: 8 }).notNull().default("0"),
  quotaBalance: decimal("quota_balance", { precision: 16, scale: 8 }).notNull().default("0"),
  quotaResetAt: timestamp("quota_reset_at", { mode: "date" }),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const orgTransactions = mysqlTable("org_transactions", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  type: varchar("type", { length: 20 }).notNull(), // 'subscribe' | 'renew' | 'recharge' | 'consume' | 'refund' | 'system'
  amount: decimal("amount", { precision: 16, scale: 8 }).notNull(), // positive = credit, negative = debit
  balanceBefore: decimal("balance_before", { precision: 16, scale: 8 }).notNull(),
  balanceAfter: decimal("balance_after", { precision: 16, scale: 8 }).notNull(),
  quotaBalanceBefore: decimal("quota_balance_before", { precision: 16, scale: 8 }),
  quotaBalanceAfter: decimal("quota_balance_after", { precision: 16, scale: 8 }),
  description: varchar("description", { length: 500 }),
  paymentMethod: varchar("payment_method", { length: 20 }), // 'wechat' | 'alipay' | 'system'
  paymentTradeNo: varchar("payment_trade_no", { length: 200 }),
  operatorUserId: varchar("operator_user_id", { length: 36 }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_org_created").on(t.orgId, t.createdAt),
]);

export const paymentOrders = mysqlTable("payment_orders", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  type: varchar("type", { length: 20 }).notNull(), // 'subscription' | 'recharge'
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"), // 'pending' | 'paid' | 'failed' | 'cancelled'
  paymentMethod: varchar("payment_method", { length: 20 }).notNull(), // 'wechat' | 'alipay'
  tradeNo: varchar("trade_no", { length: 200 }),
  metadata: json("metadata"),
  paidAt: timestamp("paid_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_payment_orders_org_created").on(t.orgId, t.createdAt),
  index("idx_payment_orders_status").on(t.status),
]);
