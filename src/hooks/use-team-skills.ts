"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { teamSkillKeys, skillVersionKeys } from "./query-keys";

export interface TeamSkill {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  model: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  docCount: number;
  versionCount: number;
}

export function useTeamSkills(teamId: string) {
  return useQuery({
    queryKey: teamSkillKeys.list(teamId),
    queryFn: async () => {
      const res = await fetch(`/api/teams/${teamId}/skills`);
      if (!res.ok) throw new Error("Failed to fetch team skills");
      return res.json() as Promise<TeamSkill[]>;
    },
    enabled: !!teamId,
  });
}

export function useTeamSkill(teamId: string, skillId: string) {
  return useQuery({
    queryKey: teamSkillKeys.detail(teamId, skillId),
    queryFn: async () => {
      const res = await fetch(`/api/teams/${teamId}/skills/${skillId}`);
      if (!res.ok) throw new Error("Failed to fetch team skill");
      return res.json();
    },
    enabled: !!teamId && !!skillId,
  });
}

export function useCreateTeamSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      body,
    }: {
      teamId: string;
      body: Record<string, unknown>;
    }) => {
      const res = await fetch(`/api/teams/${teamId}/skills`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to create team skill");
      return res.json();
    },
    onSuccess: (_data, { teamId }) => {
      queryClient.invalidateQueries({ queryKey: teamSkillKeys.list(teamId) });
    },
  });
}

export function useUpdateTeamSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      skillId,
      body,
    }: {
      teamId: string;
      skillId: string;
      body: Record<string, unknown>;
    }) => {
      const res = await fetch(
        `/api/teams/${teamId}/skills/${skillId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) throw new Error("Failed to update team skill");
    },
    onSuccess: (_data, { skillId }) => {
      queryClient.invalidateQueries({ queryKey: teamSkillKeys.all });
      queryClient.invalidateQueries({ queryKey: skillVersionKeys.list(skillId) });
    },
  });
}

export function useDeleteTeamSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      skillId,
    }: {
      teamId: string;
      skillId: string;
    }) => {
      const res = await fetch(
        `/api/teams/${teamId}/skills/${skillId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete team skill");
    },
    onMutate: async ({ teamId, skillId }) => {
      await queryClient.cancelQueries({
        queryKey: teamSkillKeys.list(teamId),
      });
      const previous = queryClient.getQueryData<TeamSkill[]>(
        teamSkillKeys.list(teamId)
      );
      queryClient.setQueryData<TeamSkill[]>(
        teamSkillKeys.list(teamId),
        (old) => old?.filter((s) => s.id !== skillId)
      );
      return { previous, teamId };
    },
    onError: (_err, { teamId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          teamSkillKeys.list(teamId),
          context.previous
        );
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamSkillKeys.all });
    },
  });
}

export function useToggleTeamSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      skillId,
      enabled,
    }: {
      teamId: string;
      skillId: string;
      enabled: boolean;
    }) => {
      const res = await fetch(
        `/api/teams/${teamId}/skills/${skillId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled }),
        }
      );
      if (!res.ok) throw new Error("Failed to toggle team skill");
    },
    onMutate: async ({ teamId, skillId, enabled }) => {
      await queryClient.cancelQueries({
        queryKey: teamSkillKeys.list(teamId),
      });
      const previous = queryClient.getQueryData<TeamSkill[]>(
        teamSkillKeys.list(teamId)
      );
      queryClient.setQueryData<TeamSkill[]>(
        teamSkillKeys.list(teamId),
        (old) =>
          old?.map((s) => (s.id === skillId ? { ...s, enabled } : s))
      );
      return { previous, teamId };
    },
    onError: (_err, { teamId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          teamSkillKeys.list(teamId),
          context.previous
        );
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamSkillKeys.all });
    },
  });
}
