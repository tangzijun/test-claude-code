"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { skillKeys, skillVersionKeys } from "./query-keys";

export interface ConsoleSkill {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  docCount: number;
  versionCount: number;
}

export interface ChatSkill {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  teamId?: string | null;
  teamName?: string | null;
}

export function useConsoleSkills(initialData?: ConsoleSkill[], enabled = true) {
  return useQuery({
    queryKey: skillKeys.consoleList(),
    queryFn: async () => {
      const res = await fetch("/api/skills/console");
      if (!res.ok) throw new Error("Failed to fetch skills");
      return res.json() as Promise<ConsoleSkill[]>;
    },
    initialData,
    staleTime: 0, // always refetch on mount when using initialData
    enabled,
  });
}

export function useChatSkills() {
  return useQuery({
    queryKey: skillKeys.chatList(),
    queryFn: async () => {
      const res = await fetch("/api/skills/list");
      if (!res.ok) throw new Error("Failed to fetch skills");
      return res.json() as Promise<ChatSkill[]>;
    },
  });
}

export function useToggleSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      enabled,
    }: {
      id: string;
      enabled: boolean;
    }) => {
      const res = await fetch(`/api/skills/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) throw new Error("Failed to toggle skill");
    },
    onMutate: async ({ id, enabled }) => {
      await queryClient.cancelQueries({ queryKey: skillKeys.consoleList() });
      const previous = queryClient.getQueryData<ConsoleSkill[]>(
        skillKeys.consoleList()
      );
      queryClient.setQueryData<ConsoleSkill[]>(
        skillKeys.consoleList(),
        (old) => old?.map((s) => (s.id === id ? { ...s, enabled } : s))
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(skillKeys.consoleList(), context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: skillKeys.all });
    },
  });
}

export function useDeleteSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/skills/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete skill");
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: skillKeys.consoleList() });
      const previous = queryClient.getQueryData<ConsoleSkill[]>(
        skillKeys.consoleList()
      );
      queryClient.setQueryData<ConsoleSkill[]>(
        skillKeys.consoleList(),
        (old) => old?.filter((s) => s.id !== id)
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(skillKeys.consoleList(), context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: skillKeys.all });
    },
  });
}

export function useCreateSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await fetch("/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to create skill");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: skillKeys.all });
    },
  });
}

export function useUpdateSkill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      body,
    }: {
      id: string;
      body: Record<string, unknown>;
    }) => {
      const res = await fetch(`/api/skills/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to update skill");
    },
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: skillKeys.all });
      queryClient.invalidateQueries({ queryKey: skillVersionKeys.list(id) });
    },
  });
}
