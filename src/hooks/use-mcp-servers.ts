"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { mcpServerKeys } from "./query-keys";

export interface McpServer {
  id: string;
  name: string;
  config: unknown;
  enabled: boolean;
  createdAt: string;
}

export function useMcpServers(initialData?: McpServer[]) {
  return useQuery({
    queryKey: mcpServerKeys.list(),
    queryFn: async () => {
      const res = await fetch("/api/mcp-servers");
      if (!res.ok) throw new Error("Failed to fetch MCP servers");
      return res.json() as Promise<McpServer[]>;
    },
    initialData,
    staleTime: 0,
  });
}

export function useToggleMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      enabled,
    }: {
      id: string;
      enabled: boolean;
    }) => {
      const res = await fetch(`/api/mcp-servers/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) throw new Error("Failed to toggle MCP server");
    },
    onMutate: async ({ id, enabled }) => {
      await queryClient.cancelQueries({ queryKey: mcpServerKeys.list() });
      const previous = queryClient.getQueryData<McpServer[]>(
        mcpServerKeys.list()
      );
      queryClient.setQueryData<McpServer[]>(mcpServerKeys.list(), (old) =>
        old?.map((s) => (s.id === id ? { ...s, enabled } : s))
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(mcpServerKeys.list(), context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: mcpServerKeys.all });
    },
  });
}

export function useDeleteMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/mcp-servers/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete MCP server");
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: mcpServerKeys.list() });
      const previous = queryClient.getQueryData<McpServer[]>(
        mcpServerKeys.list()
      );
      queryClient.setQueryData<McpServer[]>(mcpServerKeys.list(), (old) =>
        old?.filter((s) => s.id !== id)
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(mcpServerKeys.list(), context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: mcpServerKeys.all });
    },
  });
}

export function useCreateMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string; config: unknown }) => {
      const res = await fetch("/api/mcp-servers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to create MCP server");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mcpServerKeys.all });
    },
  });
}

export function useUpdateMcpServer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      body,
    }: {
      id: string;
      body: { name: string; config: unknown };
    }) => {
      const res = await fetch(`/api/mcp-servers/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to update MCP server");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mcpServerKeys.all });
    },
  });
}
