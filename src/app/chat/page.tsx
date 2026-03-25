"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { useSessionStorage } from "usehooks-ts";
import { DEFAULT_MODEL } from "@/lib/ai/models";
import { useSession } from "@/lib/auth-client";
import { AuthButton } from "@/components/auth/auth-button";
import { ChatInputCard, type ChatInputCardHandle } from "@/components/chat/chat-input-card";
import type { AttachedFile } from "@/components/chat/file-preview-strip";
import { useChatSkills, type ChatSkill } from "@/hooks/use-skills";
import { uploadFile } from "@/lib/chat/upload-file";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui/context-menu";
import { ConversationHistorySidebar } from "@/components/chat/conversation-history-sidebar";

export default function ChatPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user ?? null;
  const { data: skills = [] } = useChatSkills();
  const [selectedSkill, setSelectedSkill] = useState<ChatSkill | null>(null);
  const [input, setInput] = useState("");
  const [model, setModel] = useSessionStorage("chat-model", DEFAULT_MODEL, { initializeWithValue: false });
  const [creating, setCreating] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [sidebarOpen, setSidebarOpen] = useSessionStorage("chat-sidebar-open", false, { initializeWithValue: false });
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const inputRef = useRef<ChatInputCardHandle>(null);

  const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

  // Upload immediately on file add (no conversationId — will be associated later)
  const handleFilesAdd = useCallback((files: File[]) => {
    for (const file of files) {
      const id = crypto.randomUUID();
      const isImage = IMAGE_TYPES.has(file.type);

      const entry: AttachedFile = { id, file, status: "uploading", progress: 0 };
      setAttachedFiles((prev) => [...prev, entry]);

      // Show local preview for images while uploading
      if (isImage) {
        const reader = new FileReader();
        reader.onload = () => {
          setAttachedFiles((prev) =>
            prev.map((f) =>
              f.id === id ? { ...f, preview: reader.result as string } : f
            )
          );
        };
        reader.readAsDataURL(file);
      }

      // Upload to server immediately (conversationId = null)
      uploadFile(file, null, (progress) => {
        setAttachedFiles((prev) =>
          prev.map((f) => (f.id === id ? { ...f, progress } : f))
        );
      })
        .then((data) => {
          setAttachedFiles((prev) =>
            prev.map((f) =>
              f.id === id
                ? {
                    ...f,
                    attachmentId: data.id,
                    ossUrl: data.ossUrl,
                    textUrl: data.textUrl,
                    progress: 100,
                    status: "ready" as const,
                  }
                : f
            )
          );
        })
        .catch(() => {
          setAttachedFiles((prev) =>
            prev.map((f) =>
              f.id === id ? { ...f, status: "error" as const } : f
            )
          );
        });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async () => {
    const readyFiles = attachedFiles.filter((f) => f.status === "ready");
    if (!input.trim() && readyFiles.length === 0) return;
    if (creating) return;
    setCreating(true);
    try {
      // 1. Create conversation
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skillId: selectedSkill?.id ?? undefined,
          model,
        }),
      });
      if (!res.ok) throw new Error("Failed to create conversation");
      const conversation = await res.json();

      // 2. Collect already-uploaded attachment IDs
      const attachmentIds = readyFiles
        .map((f) => f.attachmentId)
        .filter((id): id is string => !!id);

      // 3. Associate attachments with conversation
      if (attachmentIds.length > 0) {
        await fetch("/api/chat-attachments/associate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: conversation.id,
            attachmentIds,
          }),
        });
      }

      // 4. Build display text (attachments shown via UI cards, no need for text prefix)
      const text = input.trim();

      // 5. Store initial message data in sessionStorage (include display info for attachments)
      sessionStorage.setItem(
        `chat-init-${conversation.id}`,
        JSON.stringify({
          text,
          attachmentIds,
          attachments: readyFiles
            .filter((f) => f.attachmentId && f.ossUrl)
            .map((f) => ({
              id: f.attachmentId!,
              fileName: f.file.name,
              mediaType: f.file.type,
              ossUrl: f.ossUrl!,
            })),
        })
      );

      const params = new URLSearchParams({ model });
      router.push(`/chat/${conversation.id}?${params.toString()}`);
    } catch {
      setCreating(false);
    }
  };

  const toggleSkill = (skill: ChatSkill) => {
    setSelectedSkill((prev) => (prev?.id === skill.id ? null : skill));
    inputRef.current?.focus();
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* History sidebar */}
      <ConversationHistorySidebar open={sidebarOpen} />

      {/* Main content area */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center overflow-y-auto">
        {/* Top-left history toggle button */}
        <div className="sticky top-4 left-4 z-10 self-start">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-gray-200 text-gray-500 shadow-sm transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
        </div>

        {/* Top-right user menu */}
        <div className="fixed top-4 right-4 z-10 flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/console")}
            className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
          >
          </button>
          {user && <AuthButton user={user} />}
        </div>

        {/* Center content */}
        <div className="flex flex-col items-center gap-5 px-4 py-16 w-full md:w-[760px]">
        {/* Avatar */}
        <div className="flex h-[56px] w-[56px] items-center justify-center rounded-full bg-blue-600 shadow-sm">
          {selectedSkill ? (
            <svg className="h-[26px] w-[26px] text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
            </svg>
          ) : (
            <svg
              className="h-[26px] w-[26px] text-white"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 2C6.477 2 2 6.145 2 11.243c0 2.906 1.378 5.51 3.548 7.25L4.5 22l4.196-2.098A10.7 10.7 0 0 0 12 20.486c5.523 0 10-4.145 10-9.243S17.523 2 12 2Z" />
            </svg>
          )}
        </div>

        {/* Welcome message */}
        <div className="text-center -mt-1">
          <h1 className="text-3xl font-semibold text-gray-700 tracking-tight">
            企聊聊
          </h1>
          <p className="text-sm text-gray-400 mt-1">企业AI提效平台</p>
        </div>

        {/* Input card */}
        <ChatInputCard
          ref={inputRef}
          value={input}
          onChange={setInput}
          onSubmit={handleSubmit}
          disabled={creating}
          skills={skills}
          selectedSkill={selectedSkill}
          onSkillSelect={setSelectedSkill}
          model={model}
          onModelChange={setModel}
          attachedFiles={attachedFiles}
          onFilesChange={setAttachedFiles}
          onFilesAdd={handleFilesAdd}
        />

        {/* Skill tags */}
        {skills.length === 0 ? (
          <p className="text-sm text-gray-400">
            还没有技能？{" "}
            <button
              type="button"
              onClick={() => router.push("/console/skills/new")}
              className="text-blue-500 hover:underline"
            >
              创建第一个
            </button>
          </p>
        ) : (
          <div className="flex flex-col gap-4 w-full max-w-[760px]">
            {/* Category tabs */}
            {(() => {
              const tabs = [...new Set(skills.map((s) => s.category).filter(Boolean) as string[])];
              if (tabs.length === 0) return null;
              return (
                <div className="flex flex-wrap gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveCategory(null)}
                    className={`pb-1 text-sm font-medium transition-colors border-b-2 ${
                      activeCategory === null
                        ? "border-blue-500 text-gray-700"
                        : "border-transparent text-gray-400 hover:text-gray-600"
                    }`}
                  >
                    全部
                  </button>
                  {tabs.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(activeCategory === cat ? null : cat)}
                      className={`pb-1 text-sm font-medium transition-colors border-b-2 ${
                        activeCategory === cat
                          ? "border-blue-500 text-gray-700"
                          : "border-transparent text-gray-400 hover:text-gray-600"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              );
            })()}

            {/* Skill grid grouped by personal/org */}
            {(() => {
              const filteredSkills = activeCategory
                ? skills.filter((s) => s.category === activeCategory)
                : skills;
              const groups: { key: string; label: string; skills: ChatSkill[] }[] = [];
              const personal: ChatSkill[] = [];
              const teamMap = new Map<string, { name: string; skills: ChatSkill[] }>();
              for (const skill of filteredSkills) {
                if (skill.teamId && skill.teamName) {
                  let group = teamMap.get(skill.teamId);
                  if (!group) {
                    group = { name: skill.teamName, skills: [] };
                    teamMap.set(skill.teamId, group);
                  }
                  group.skills.push(skill);
                } else {
                  personal.push(skill);
                }
              }
              if (personal.length > 0) {
                groups.push({ key: "personal", label: "个人技能", skills: personal });
              }
              for (const [teamId, group] of teamMap) {
                groups.push({ key: teamId, label: group.name, skills: group.skills });
              }
              if (groups.length === 0) {
                return (
                  <p className="text-sm text-gray-400 text-center py-4">
                    该分类下暂无技能
                  </p>
                );
              }
              return groups.map((group) => (
                <div key={group.key}>
                  <div className="text-[12px] text-gray-400 font-medium mb-2">{group.label}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {group.skills.map((skill) => (
                      <ContextMenu key={skill.id}>
                        <ContextMenuTrigger asChild>
                          <button
                            type="button"
                            onClick={() => toggleSkill(skill)}
                            className="flex items-center gap-2 rounded-xl px-3 py-3 text-[13px] font-medium shadow-sm transition-colors bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-gray-900 text-left"
                          >
                            <svg className="h-4 w-4 shrink-0 text-gray-400" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
                            </svg>
                            <span className="truncate" title={skill.name}>{skill.name}</span>
                          </button>
                        </ContextMenuTrigger>
                        <ContextMenuContent>
                          <ContextMenuItem
                            onClick={() =>
                              router.push(
                                skill.teamId
                                  ? `/console/teams/${skill.teamId}/skills/${skill.id}`
                                  : `/console/skills/${skill.id}`
                              )
                            }
                          >
                            修改技能
                          </ContextMenuItem>
                        </ContextMenuContent>
                      </ContextMenu>
                    ))}
                  </div>
                </div>
              ));
            })()}
            <div className="flex justify-center">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-900 shadow-sm transition-colors"
                  >
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                      <circle cx="5" cy="12" r="2" />
                      <circle cx="12" cy="12" r="2" />
                      <circle cx="19" cy="12" r="2" />
                    </svg>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center">
                  <DropdownMenuItem onClick={() => router.push("/console")}>
                    管理技能
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push("/console/skills/new")}>
                    添加技能
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
