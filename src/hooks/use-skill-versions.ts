"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { skillVersionKeys } from "./query-keys";
import { skillKeys } from "./query-keys";

interface SkillVersionSummary {
  id: string;
  version: number;
  name: string;
  description: string | null;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  isCurrent: boolean;
}

interface SkillVersionDetail extends SkillVersionSummary {
  category: string | null;
  systemPrompt: string | null;
  rawSkillMd: string | null;
}

export function useSkillVersions(skillId: string) {
  return useQuery({
    queryKey: skillVersionKeys.list(skillId),
    queryFn: async () => {
      const res = await fetch(`/api/skills/${skillId}/versions`);
      if (!res.ok) throw new Error("Failed to fetch versions");
      return res.json() as Promise<SkillVersionSummary[]>;
    },
  });
}

export function useSkillVersion(skillId: string, versionId: string | null) {
  return useQuery({
    queryKey: skillVersionKeys.detail(skillId, versionId ?? ""),
    queryFn: async () => {
      const res = await fetch(
        `/api/skills/${skillId}/versions/${versionId}`
      );
      if (!res.ok) throw new Error("Failed to fetch version");
      return res.json() as Promise<SkillVersionDetail>;
    },
    enabled: !!versionId,
  });
}

export function useRestoreVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      skillId,
      versionId,
    }: {
      skillId: string;
      versionId: string;
    }) => {
      const res = await fetch(
        `/api/skills/${skillId}/versions/${versionId}/restore`,
        { method: "POST" }
      );
      if (!res.ok) throw new Error("Failed to restore version");
      return res.json();
    },
    onSuccess: (_data, { skillId }) => {
      queryClient.invalidateQueries({ queryKey: skillKeys.all });
      queryClient.invalidateQueries({
        queryKey: skillVersionKeys.list(skillId),
      });
    },
  });
}
