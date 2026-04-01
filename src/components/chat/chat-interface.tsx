"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSessionStorage } from "usehooks-ts";
import { MessageBubble, type MessageAttachment } from "./message-bubble";
import { ChatInputCard, type ChatInputCardHandle } from "./chat-input-card";
import type { AttachedFile } from "./file-preview-strip";
import { uploadFile } from "@/lib/chat/upload-file";
import { DEFAULT_MODEL } from "@/lib/ai/models";
import { toast } from "sonner";
import type { UIMessage } from "ai";

interface ChatInterfaceProps {
  conversationId: string;
  skillId?: string;
  avatarId?: string | null;
  agentName?: string;
  initialMessages?: UIMessage[];
  initialAttachments?: Record<string, MessageAttachment[]>;
  modelOverride?: string;
  isShareMode?: boolean;
  selectedMessageIds?: Set<string>;
  onToggleMessage?: (messageId: string) => void;
  onMessagesChange?: (messages: UIMessage[]) => void;
}

const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

export function ChatInterface({
  conversationId,
  skillId,
  avatarId,
  agentName,
  initialMessages = [],
  initialAttachments = {},
  modelOverride,
  isShareMode = false,
  selectedMessageIds,
  onToggleMessage,
  onMessagesChange,
}: ChatInterfaceProps) {
  const [storedModel, setStoredModel] = useSessionStorage("chat-model", DEFAULT_MODEL, { initializeWithValue: false });
  const [model, setModelRaw] = useState(modelOverride ?? storedModel);
  const setModel = useCallback((v: string) => {
    setModelRaw(v);
    setStoredModel(v);
  }, [setStoredModel]);

  // attachmentIds to send with the next message (for API)
  const pendingAttachmentIds = useRef<string[]>([]);
  // display data for attachments being sent (for immediate UI render)
  const pendingDisplayAttachments = useRef<MessageAttachment[]>([]);
  // pending attachments as state — available in the same render as the new message
  const [pendingAtts, setPendingAtts] = useState<MessageAttachment[] | null>(null);
  // local attachment map: starts from server-loaded initialAttachments, updated on send
  const [localAttachments, setLocalAttachments] = useState<Record<string, MessageAttachment[]>>(initialAttachments);
  // track known user message IDs to detect newly added ones
  const knownUserMessageIds = useRef<Set<string>>(
    new Set(initialMessages.filter((m) => m.role === "user").map((m) => m.id))
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: {
          skillId,
          conversationId,
          modelOverride: skillId ? undefined : model,
          get attachmentIds() {
            const ids = pendingAttachmentIds.current;
            pendingAttachmentIds.current = [];
            return ids.length > 0 ? ids : undefined;
          },
        },
      }),
    [skillId, conversationId, model]
  );

  const { messages, sendMessage, stop, status, error } = useChat({
    transport,
    messages: initialMessages,
  });

  const [input, setInput] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<ChatInputCardHandle>(null);
  const isAtBottom = useRef(true);
  const isLoading = status === "streaming" || status === "submitted";
  const initialSent = useRef(false);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  const handleScroll = useCallback(() => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    isAtBottom.current = scrollHeight - scrollTop - clientHeight < 40;
  }, []);

  // Auto-focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Auto-send initial message from sessionStorage (set by /chat page)
  useEffect(() => {
    if (initialSent.current || initialMessages.length > 0) return;

    const initKey = `chat-init-${conversationId}`;
    const stored = sessionStorage.getItem(initKey);
    if (!stored) return;

    initialSent.current = true;
    sessionStorage.removeItem(initKey);

    try {
      const { text, attachmentIds, attachments } = JSON.parse(stored) as {
        text: string;
        attachmentIds?: string[];
        attachments?: MessageAttachment[];
      };
      if (attachmentIds && attachmentIds.length > 0) {
        pendingAttachmentIds.current = attachmentIds;
      }
      if (attachments && attachments.length > 0) {
        pendingDisplayAttachments.current = attachments;
        setPendingAtts(attachments);
      }
      sendMessage({ text });
    } catch {
      // Legacy fallback: plain text string
      sendMessage({ text: stored });
    }
  }, [initialMessages.length, sendMessage, conversationId]);

  // Detect new user messages and associate pending display attachments before paint
  useLayoutEffect(() => {
    for (const msg of messages) {
      if (msg.role !== "user") continue;
      if (knownUserMessageIds.current.has(msg.id)) continue;
      knownUserMessageIds.current.add(msg.id);
      if (pendingDisplayAttachments.current.length > 0) {
        const atts = pendingDisplayAttachments.current;
        pendingDisplayAttachments.current = [];
        setLocalAttachments((prev) => ({ ...prev, [msg.id]: atts }));
        setPendingAtts(null);
      }
    }
  }, [messages]);

  // Notify parent of messages changes (for share mode)
  useEffect(() => {
    onMessagesChange?.(messages);
  }, [messages, onMessagesChange]);

  // Auto-scroll only when user is at bottom
  useEffect(() => {
    if (isAtBottom.current) {
      scrollToBottom();
    }
  }, [messages, scrollToBottom]);

  const handleFilesAdd = useCallback(
    (files: File[]) => {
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

        // Upload with progress tracking
        uploadFile(file, conversationId, (progress) => {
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
          .catch((err: Error) => {
            toast.error(`文件上传失败: ${err.message}`);
            setAttachedFiles((prev) =>
              prev.map((f) =>
                f.id === id ? { ...f, status: "error" as const } : f
              )
            );
          });
      }
    },
    [conversationId]
  );

  const handleSubmit = useCallback(() => {
    const hasText = input.trim().length > 0;
    const readyFiles = attachedFiles.filter((f) => f.status === "ready");
    if (!hasText && readyFiles.length === 0) return;
    if (isLoading) stop();

    isAtBottom.current = true;

    // Collect attachment IDs to send with the message
    const attachmentIds = readyFiles
      .map((f) => f.attachmentId)
      .filter((id): id is string => !!id);

    if (attachmentIds.length > 0) {
      pendingAttachmentIds.current = attachmentIds;
    }

    // Store display data for immediate UI render (before server round-trip)
    if (readyFiles.length > 0) {
      const displayAtts = readyFiles
        .filter((f) => f.attachmentId && f.ossUrl)
        .map((f) => ({
          id: f.attachmentId!,
          fileName: f.file.name,
          mediaType: f.file.type,
          ossUrl: f.ossUrl!,
        }));
      pendingDisplayAttachments.current = displayAtts;
      setPendingAtts(displayAtts);
    }

    sendMessage({ text: input.trim() });

    setInput("");
    setAttachedFiles([]);

    // Re-focus input after sending
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, [input, attachedFiles, isLoading, stop, sendMessage]);

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Messages area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6" ref={scrollRef} onScroll={handleScroll}>
        <div className="mx-auto max-w-[790px] space-y-4">
          {messages.length === 0 && !initialSent.current && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <h3 className="text-lg font-semibold text-gray-700">开始对话</h3>
              <p className="mt-2 text-sm text-gray-400">
                发送消息，开始与这个 Agent 交流。
              </p>
            </div>
          )}
          {messages.map((message) => {
            // Use localAttachments if available; fall back to pendingAtts for
            // the newest user message whose attachments haven't been associated yet
            let attachments = localAttachments[message.id];
            if (!attachments && message.role === "user" && pendingAtts) {
              const isLatestUser = !messages.some(
                (m, i) => m.role === "user" && messages.indexOf(message) < i
              );
              if (isLatestUser) attachments = pendingAtts;
            }
            const isSelected = selectedMessageIds?.has(message.id) ?? false;
            return (
              <div
                key={message.id}
                data-message-id={message.id}
                className={`flex items-start gap-2${isShareMode ? " cursor-pointer rounded-lg transition-colors" : ""}`}
                onClick={isShareMode ? () => onToggleMessage?.(message.id) : undefined}
              >
                {isShareMode && (
                  <div
                    className="mt-2 shrink-0 flex items-center justify-center h-5 w-5 rounded border border-gray-300 transition-colors"
                    style={isSelected ? { backgroundColor: "#3b82f6", borderColor: "#3b82f6" } : {}}
                  >
                    {isSelected && (
                      <svg className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path d="M5 13l4 4L19 7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <MessageBubble
                    role={message.role as "user" | "assistant"}
                    content={
                      message.parts
                        ?.filter(
                          (p): p is { type: "text"; text: string } =>
                            p.type === "text"
                        )
                        .map((p) => p.text)
                        .join("") || ""
                    }
                    attachments={attachments}
                    avatarId={avatarId}
                    agentName={agentName}
                  />
                </div>
              </div>
            );
          })}
          {isLoading && messages[messages.length - 1]?.role === "user" && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-white border border-gray-100 px-4 py-3 shadow-sm">
                <div className="flex space-x-1">
                  <div className="h-2 w-2 animate-bounce rounded-full bg-gray-400" />
                  <div className="h-2 w-2 animate-bounce rounded-full bg-gray-400 [animation-delay:0.1s]" />
                  <div className="h-2 w-2 animate-bounce rounded-full bg-gray-400 [animation-delay:0.2s]" />
                </div>
              </div>
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
              错误：{error.message}
            </div>
          )}
        </div>
      </div>

      {/* Input — fixed at bottom (hidden in share mode) */}
      {!isShareMode && <div className="shrink-0 flex justify-center px-4 pb-6 pt-2">
        <ChatInputCard
          ref={inputRef}
          value={input}
          onChange={setInput}
          onSubmit={handleSubmit}
          isLoading={isLoading}
          onStop={stop}
          showModelSelector={false}
          showSkillInput={false}
          placeholder="输入消息..."
          attachedFiles={attachedFiles}
          onFilesChange={setAttachedFiles}
          onFilesAdd={handleFilesAdd}
        />
      </div>}
    </div>
  );
}
