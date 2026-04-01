export const INDUSTRIES = [
  "互联网/科技",
  "金融",
  "教育",
  "医疗健康",
  "制造业",
  "零售/电商",
  "房地产",
  "咨询/专业服务",
  "媒体/文娱",
  "政府/公共事业",
  "其他",
] as const;

export type Industry = (typeof INDUSTRIES)[number];

export const ORG_SCALES = ["1-10", "11-50", "51-200", "200+"] as const;

export type OrgScale = (typeof ORG_SCALES)[number];
