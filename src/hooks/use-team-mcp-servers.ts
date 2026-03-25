"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { teamMcpServerKeys } from "./query-keys";

export interface TeamMcpServer {
  id: string;
  name: string;
  config: unknown;
  enabled: boolean;
  createdAt: string;
}

export function useTeamMcpServers(teamId: string) {
  return useQuery({
    queryKey: teamMcpServerKeys.list(teamId),
    queryFn: async () => {
      const res = await fetch(`/api/teams/${teamId}/mcp-servers`);
      if (!res.ok) throw new Error("Failed to fetch team MCP servers");
      return res.json() as Promise<TeamMcpServer[]>;
    },
    enabled: !!teamId,
  });
}

export function useTeamMcpServer(teamId: string, serverId: string) {
  return useQuery({
    queryKey: teamMcpServerKeys.detail(teamId, serverId),
    queryFn: async () => {
      const res = await fetch(
        `/api/teams/${teamId}/mcp-servers/${serverId}`
      );
      if (!res.ok) throw new Error("Failed to fetch team MCP server");
      return res.json();
    },
    enabled: !!teamId && !!serverId,
  });
}

export function useCreateTeamMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      body,
    }: {
      teamId: string;
      body: { name: string; config: unknown };
    }) => {
      const res = await fetch(`/api/teams/${teamId}/mcp-servers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to create team MCP server");
      return res.json();
    },
    onSuccess: (_data, { teamId }) => {
      queryClient.invalidateQueries({
        queryKey: teamMcpServerKeys.list(teamId),
      });
    },
  });
}

export function useUpdateTeamMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      serverId,
      body,
    }: {
      teamId: string;
      serverId: string;
      body: { name?: string; config?: unknown; enabled?: boolean };
    }) => {
      const res = await fetch(
        `/api/teams/${teamId}/mcp-servers/${serverId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) throw new Error("Failed to update team MCP server");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamMcpServerKeys.all });
    },
  });
}

export function useDeleteTeamMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      serverId,
    }: {
      teamId: string;
      serverId: string;
    }) => {
      const res = await fetch(
        `/api/teams/${teamId}/mcp-servers/${serverId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete team MCP server");
    },
    onMutate: async ({ teamId, serverId }) => {
      await queryClient.cancelQueries({
        queryKey: teamMcpServerKeys.list(teamId),
      });
      const previous = queryClient.getQueryData<TeamMcpServer[]>(
        teamMcpServerKeys.list(teamId)
      );
      queryClient.setQueryData<TeamMcpServer[]>(
        teamMcpServerKeys.list(teamId),
        (old) => old?.filter((s) => s.id !== serverId)
      );
      return { previous, teamId };
    },
    onError: (_err, { teamId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          teamMcpServerKeys.list(teamId),
          context.previous
        );
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamMcpServerKeys.all });
    },
  });
}

export function useToggleTeamMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      serverId,
      enabled,
    }: {
      teamId: string;
      serverId: string;
      enabled: boolean;
    }) => {
      const res = await fetch(
        `/api/teams/${teamId}/mcp-servers/${serverId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled }),
        }
      );
      if (!res.ok) throw new Error("Failed to toggle team MCP server");
    },
    onMutate: async ({ teamId, serverId, enabled }) => {
      await queryClient.cancelQueries({
        queryKey: teamMcpServerKeys.list(teamId),
      });
      const previous = queryClient.getQueryData<TeamMcpServer[]>(
        teamMcpServerKeys.list(teamId)
      );
      queryClient.setQueryData<TeamMcpServer[]>(
        teamMcpServerKeys.list(teamId),
        (old) =>
          old?.map((s) => (s.id === serverId ? { ...s, enabled } : s))
      );
      return { previous, teamId };
    },
    onError: (_err, { teamId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          teamMcpServerKeys.list(teamId),
          context.previous
        );
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamMcpServerKeys.all });
    },
  });
}
