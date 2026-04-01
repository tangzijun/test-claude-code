export const AVATARS = [
  { id: "pixel-developer", label: "开发工程师", color: "#3B82F6" },
  { id: "pixel-designer", label: "UI/UX 设计师", color: "#EC4899" },
  { id: "pixel-marketer", label: "营销专员", color: "#F97316" },
  { id: "pixel-writer", label: "文案/写作", color: "#8B5CF6" },
  { id: "pixel-analyst", label: "数据分析师", color: "#06B6D4" },
  { id: "pixel-support", label: "客服专员", color: "#10B981" },
  { id: "pixel-ops", label: "运营专员", color: "#F59E0B" },
  { id: "pixel-finance", label: "财务会计", color: "#6366F1" },
  { id: "pixel-legal", label: "法务顾问", color: "#78716C" },
  { id: "pixel-hr", label: "人力资源", color: "#14B8A6" },
  { id: "pixel-product", label: "产品经理", color: "#A855F7" },
  { id: "pixel-translator", label: "翻译专员", color: "#2563EB" },
  { id: "pixel-researcher", label: "研究员", color: "#059669" },
  { id: "pixel-sales", label: "销售顾问", color: "#DC2626" },
  { id: "pixel-teacher", label: "培训导师", color: "#D946EF" },
  { id: "pixel-general", label: "通用助手", color: "#6B7280" },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];

export function getAvatarUrl(avatarId: string | null | undefined): string {
  const id =
    avatarId && AVATARS.some((a) => a.id === avatarId)
      ? avatarId
      : "pixel-general";
  return `/avatars/${id}.png`;
}

export function getAvatarById(avatarId: string | null | undefined) {
  return AVATARS.find((a) => a.id === avatarId) ?? AVATARS[AVATARS.length - 1];
}
