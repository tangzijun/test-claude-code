type GroupableSkill = {
  id: string;
  name: string;
  category: string | null;
};

export function groupHomeSkillsByCategory<T extends GroupableSkill>(skills: T[]) {
  const grouped = new Map<string, T[]>();
  const uncategorized: T[] = [];

  for (const skill of skills) {
    if (!skill.category) {
      uncategorized.push(skill);
      continue;
    }

    const existing = grouped.get(skill.category) ?? [];
    existing.push(skill);
    grouped.set(skill.category, existing);
  }

  const result = Array.from(grouped.entries()).map(([category, items]) => ({
    key: category,
    label: category,
    skills: items,
  }));

  if (uncategorized.length > 0) {
    result.push({
      key: "uncategorized",
      label: "未分类",
      skills: uncategorized,
    });
  }

  return result;
}
