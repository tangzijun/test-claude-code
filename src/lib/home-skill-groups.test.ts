import { describe, expect, it } from "bun:test";
import { groupHomeSkillsByCategory } from "@/lib/home-skill-groups";

describe("groupHomeSkillsByCategory", () => {
  it("groups skills by category and places uncategorized items last", () => {
    const groups = groupHomeSkillsByCategory([
      { id: "1", name: "A", category: "分析" },
      { id: "2", name: "B", category: null },
      { id: "3", name: "C", category: "审核" },
      { id: "4", name: "D", category: "分析" },
    ]);

    expect(groups).toEqual([
      {
        key: "分析",
        label: "分析",
        skills: [
          { id: "1", name: "A", category: "分析" },
          { id: "4", name: "D", category: "分析" },
        ],
      },
      {
        key: "审核",
        label: "审核",
        skills: [{ id: "3", name: "C", category: "审核" }],
      },
      {
        key: "uncategorized",
        label: "未分类",
        skills: [{ id: "2", name: "B", category: null }],
      },
    ]);
  });
});
