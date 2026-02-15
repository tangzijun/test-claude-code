"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessageBubble } from "./message-bubble";
import { ChatInputCard } from "./chat-input-card";
import type { UIMessage } from "ai";

interface ChatInterfaceProps {
  conversationId: string;
  skillId?: string;
  initialMessages?: UIMessage[];
  initialMessage?: string;
  modelOverride?: string;
}

export function ChatInterface({
  conversationId,
  skillId,
  initialMessages = [],
  initialMessage,
  modelOverride,
}: ChatInterfaceProps) {
  const [model, setModel] = useState(
    modelOverride ?? "anthropic/claude-sonnet-4-5"
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: { skillId, conversationId, modelOverride: model },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [skillId, conversationId, model]
  );

  const { messages, sendMessage, stop, status, error } = useChat({
    transport,
    messages: initialMessages,
  });

  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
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

  // Auto-send initialMessage from URL query param
  useEffect(() => {
    if (initialMessage && !initialSent.current && initialMessages.length === 0) {
      initialSent.current = true;
      sendMessage({ text: initialMessage });
    }
  }, [initialMessage, initialMessages.length, sendMessage]);

  // Auto-scroll only when user is at bottom
  useEffect(() => {
    if (isAtBottom.current) {
      scrollToBottom();
    }
  }, [messages, scrollToBottom]);

  const handleSubmit = () => {
    if (!input.trim() || isLoading) return;
    isAtBottom.current = true;
    sendMessage({ text: input.trim() });
    setInput("");
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Messages area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6" ref={scrollRef} onScroll={handleScroll}>
        <div className="mx-auto max-w-2xl space-y-4">
          {messages.length === 0 && !initialMessage && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <h3 className="text-lg font-semibold text-gray-700">开始对话</h3>
              <p className="mt-2 text-sm text-gray-400">
                发送消息，开始与这个 AI 技能交流。
              </p>
            </div>
          )}
          {messages.map((message) => (
            <MessageBubble
              key={message.id}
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
            />
          ))}
          {isLoading && messages[messages.length - 1]?.role === "user" && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-white/80 backdrop-blur-sm px-4 py-3 shadow-sm">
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

      {/* Input — fixed at bottom */}
      <div className="shrink-0 flex justify-center px-4 pb-6 pt-2">
        <ChatInputCard
          value={input}
          onChange={setInput}
          onSubmit={handleSubmit}
          disabled={isLoading}
          isLoading={isLoading}
          onStop={stop}
          model={model}
          onModelChange={setModel}
          placeholder="输入消息..."
        />
      </div>
    </div>
  );
}
