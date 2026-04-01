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
  orgId: varchar("org_id", { length: 36 }).references(() => orgs.id, {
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
  avatarId: varchar("avatar_id", { length: 50 }).default("pixel-general"),
  jobTitle: varchar("job_title", { length: 100 }),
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
  orgId: varchar("org_id", { length: 36 }).references(() => orgs.id, {
    onDelete: "cascade",
  }),
  agentId: varchar("agent_id", { length: 36 }).references(() => skills.id, {
    onDelete: "set null",
  }),
  title: text("title"),
  model: varchar("model", { length: 255 }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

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

export const conversationInputSnapshots = mysqlTable("conversation_input_snapshots", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  conversationId: varchar("conversation_id", { length: 36 })
    .references(() => conversations.id, { onDelete: "cascade" })
    .notNull(),
  userMessageId: varchar("user_message_id", { length: 36 }).references(
    () => messages.id,
    { onDelete: "set null" }
  ),
  model: varchar("model", { length: 255 }),
  systemPrompt: text("system_prompt").notNull(),
  inputMessages: json("input_messages").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (t) => [
  index("idx_snapshot_conversation").on(t.conversationId),
  index("idx_snapshot_user_message").on(t.userMessageId),
]);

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
  agentId: varchar("agent_id", { length: 36 }).references(() => skills.id, {
    onDelete: "set null",
  }),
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
  index("idx_agent").on(t.agentId),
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
    .notNull(),
  orgId: varchar("org_id", { length: 36 })
    .references(() => orgs.id, { onDelete: "cascade" })
    .notNull(),
  boundAt: timestamp("bound_at", { mode: "date" }).defaultNow().notNull(),
  role: varchar("role", { length: 20 }).notNull().default("member"), // 'owner' | 'admin' | 'agent_admin' | 'member'
}, (t) => [unique().on(t.orgId, t.userId)]);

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
  name: varchar("name", { length: 255 }).notNull(),
  config: json("config").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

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
