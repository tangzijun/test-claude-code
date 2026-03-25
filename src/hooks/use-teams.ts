"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { teamKeys, inviteKeys } from "./query-keys";

export interface Team {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string;
  role: string;
  memberCount: number;
  createdAt: string;
}

export interface TeamMember {
  id: string;
  userId: string;
  userName: string | null;
  role: string;
  joinedAt: string;
}

export interface TeamDetail {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string;
  createdAt: string;
  members: TeamMember[];
  currentUserRole: string;
  currentUserId: string;
}

export interface InviteInfo {
  teamId: string;
  teamName: string;
  teamDescription: string | null;
  memberCount: number;
  alreadyMember?: boolean;
  needsLogin?: boolean;
}

export function useTeams(initialData?: Team[]) {
  return useQuery({
    queryKey: teamKeys.list(),
    queryFn: async () => {
      const res = await fetch("/api/teams");
      if (!res.ok) throw new Error("Failed to fetch teams");
      return res.json() as Promise<Team[]>;
    },
    initialData,
    staleTime: 0,
  });
}

export function useTeam(id: string) {
  return useQuery({
    queryKey: teamKeys.detail(id),
    queryFn: async () => {
      const res = await fetch(`/api/teams/${id}`);
      if (!res.ok) throw new Error("Failed to fetch team");
      return res.json() as Promise<TeamDetail>;
    },
    enabled: !!id,
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string; description?: string }) => {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to create team");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      body,
    }: {
      id: string;
      body: { name?: string; description?: string };
    }) => {
      const res = await fetch(`/api/teams/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to update team");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/teams/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete team");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}

export function useRegenerateInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/teams/${id}/regenerate-invite`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to regenerate invite");
      return res.json() as Promise<{ inviteCode: string }>;
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: teamKeys.detail(id),
      });
      queryClient.invalidateQueries({ queryKey: teamKeys.list() });
    },
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ teamId, userId }: { teamId: string; userId: string }) => {
      const res = await fetch(
        `/api/teams/${teamId}/members/${userId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to remove member");
      }
    },
    onSuccess: (_data, { teamId }) => {
      queryClient.invalidateQueries({
        queryKey: teamKeys.detail(teamId),
      });
      queryClient.invalidateQueries({ queryKey: teamKeys.list() });
    },
  });
}

export function useUpdateMemberRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      userId,
      role,
    }: {
      teamId: string;
      userId: string;
      role: "admin" | "member";
    }) => {
      const res = await fetch(
        `/api/teams/${teamId}/members/${userId}/role`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role }),
        }
      );
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update role");
      }
    },
    onSuccess: (_data, { teamId }) => {
      queryClient.invalidateQueries({
        queryKey: teamKeys.detail(teamId),
      });
      queryClient.invalidateQueries({ queryKey: teamKeys.list() });
    },
  });
}

export function useInviteInfo(code: string) {
  return useQuery({
    queryKey: inviteKeys.info(code),
    queryFn: async () => {
      const res = await fetch(`/api/invite/${code}`);
      if (!res.ok) throw new Error("Invalid invite");
      return res.json() as Promise<InviteInfo>;
    },
    enabled: !!code,
    retry: false,
  });
}

export function useJoinTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const res = await fetch(`/api/invite/${code}/join`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to join team");
      }
      return res.json() as Promise<{ teamId: string }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
}
