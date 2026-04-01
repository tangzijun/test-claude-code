"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { documentKeys, skillKeys } from "./query-keys";

export interface Document {
  id: string;
  fileName: string;
  fileSize: number | null;
  createdAt: string;
}

// Represents a file already uploaded to OSS but not yet linked to a skill in DB
export interface PendingDoc {
  tempId: string;   // local UI key only
  fileName: string;
  fileUrl: string;
  textUrl: string | null;
  mediaType: string;
  fileSize: number;
}

export function useDocuments(skillId: string) {
  return useQuery({
    queryKey: documentKeys.bySkill(skillId),
    queryFn: async () => {
      const res = await fetch(`/api/documents?skillId=${skillId}`);
      if (!res.ok) throw new Error("Failed to fetch documents");
      return res.json() as Promise<Document[]>;
    },
  });
}

// Upload a file to OSS without linking to a skill yet (for new skill creation)
export function useUploadToOss() {
  return useMutation({
    mutationFn: async (file: File): Promise<Omit<PendingDoc, "tempId">> => {
      const params = new URLSearchParams({
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
      });
      const res = await fetch(`/api/documents/upload?${params.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: file,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Upload failed");
      }
      return res.json();
    },
  });
}

// Upload a file directly to an existing skill (edit page)
export function useUploadDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      file,
      skillId,
    }: {
      file: File;
      skillId: string;
    }) => {
      const params = new URLSearchParams({
        fileName: file.name,
        fileType: file.type,
        skillId,
      });
      const res = await fetch(`/api/documents/upload?${params.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: file,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Upload failed");
      }
      return res.json();
    },
    onSuccess: (_data, { skillId }) => {
      queryClient.invalidateQueries({
        queryKey: documentKeys.bySkill(skillId),
      });
      queryClient.invalidateQueries({ queryKey: skillKeys.consoleList() });
    },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      docId,
    }: {
      docId: string;
      skillId: string;
    }) => {
      const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete document");
    },
    onMutate: async ({ docId, skillId }) => {
      await queryClient.cancelQueries({
        queryKey: documentKeys.bySkill(skillId),
      });
      const previous = queryClient.getQueryData<Document[]>(
        documentKeys.bySkill(skillId)
      );
      queryClient.setQueryData<Document[]>(
        documentKeys.bySkill(skillId),
        (old) => old?.filter((d) => d.id !== docId)
      );
      return { previous, skillId };
    },
    onError: (_err, { skillId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          documentKeys.bySkill(skillId),
          context.previous
        );
      }
    },
    onSettled: (_data, _err, { skillId }) => {
      queryClient.invalidateQueries({
        queryKey: documentKeys.bySkill(skillId),
      });
      queryClient.invalidateQueries({ queryKey: skillKeys.consoleList() });
    },
  });
}
