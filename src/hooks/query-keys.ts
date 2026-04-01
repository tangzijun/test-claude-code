export const skillKeys = {
  all: ["skills"] as const,
  consoleList: () => [...skillKeys.all, "console-list"] as const,
  chatList: () => [...skillKeys.all, "chat-list"] as const,
};

export const documentKeys = {
  all: ["documents"] as const,
  bySkill: (skillId: string) =>
    [...documentKeys.all, "skill", skillId] as const,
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
