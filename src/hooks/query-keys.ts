export const skillKeys = {
  all: ["skills"] as const,
  consoleList: () => [...skillKeys.all, "console-list"] as const,
  chatList: () => [...skillKeys.all, "chat-list"] as const,
};

export const mcpServerKeys = {
  all: ["mcp-servers"] as const,
  list: () => [...mcpServerKeys.all, "list"] as const,
};

export const documentKeys = {
  all: ["documents"] as const,
  bySkill: (skillId: string) =>
    [...documentKeys.all, "skill", skillId] as const,
};

export const teamKeys = {
  all: ["teams"] as const,
  list: () => [...teamKeys.all, "list"] as const,
  detail: (id: string) => [...teamKeys.all, "detail", id] as const,
};

export const inviteKeys = {
  all: ["invites"] as const,
  info: (code: string) => [...inviteKeys.all, "info", code] as const,
};

export const skillVersionKeys = {
  all: ["skill-versions"] as const,
  list: (skillId: string) => [...skillVersionKeys.all, "list", skillId] as const,
  detail: (skillId: string, versionId: string) =>
    [...skillVersionKeys.all, "detail", skillId, versionId] as const,
};

export const teamSkillKeys = {
  all: ["team-skills"] as const,
  list: (teamId: string) => [...teamSkillKeys.all, "list", teamId] as const,
  detail: (teamId: string, skillId: string) =>
    [...teamSkillKeys.all, "detail", teamId, skillId] as const,
};

export const teamMcpServerKeys = {
  all: ["team-mcp-servers"] as const,
  list: (teamId: string) => [...teamMcpServerKeys.all, "list", teamId] as const,
  detail: (teamId: string, serverId: string) =>
    [...teamMcpServerKeys.all, "detail", teamId, serverId] as const,
};
