"use client";

import { memo, useState, useCallback, useDeferredValue, useEffect, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import rehypeRaw from "rehype-raw";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { classifyAttachmentMediaType, formatAudioDuration } from "@/lib/chat/voice-utils";

export interface MessageAttachment {
  id: string;
  fileName: string;
  mediaType: string;
  ossUrl: string;
}

interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
  attachments?: MessageAttachment[];
  avatarId?: string | null;
  agentName?: string;
}

function getDocIcon(mediaType: string, fileName?: string) {
  if (mediaType === "application/pdf") return "PDF";
  if (mediaType.includes("wordprocessingml")) return "DOC";
  if (mediaType.includes("presentationml")) return "PPT";
  if (mediaType.includes("spreadsheetml") || mediaType === "application/vnd.ms-excel") return "XLS";
  if (mediaType === "application/json") return "JSON";
  if (mediaType === "text/markdown" || mediaType === "text/x-markdown" || fileName?.endsWith(".md")) return "MD";
  if (mediaType === "text/plain" || fileName?.endsWith(".txt")) return "TXT";
  return "FILE";
}

function getDocLabel(mediaType: string) {
  if (mediaType === "application/pdf") return "PDF 文档";
  if (mediaType.includes("wordprocessingml")) return "Word 文档";
  if (mediaType.includes("presentationml")) return "PPT 演示";
  if (mediaType.includes("spreadsheetml") || mediaType === "application/vnd.ms-excel") return "Excel 表格";
  if (mediaType === "application/json") return "JSON 文件";
  if (mediaType === "text/markdown" || mediaType === "text/x-markdown") return "Markdown 文件";
  if (mediaType === "text/plain") return "文本文件";
  return "文件";
}

function AudioAttachmentCard({ attachment }: { attachment: MessageAttachment }) {
  const [duration, setDuration] = useState<string | null>(null);

  useEffect(() => {
    const audio = document.createElement("audio");
    audio.preload = "metadata";
    audio.src = attachment.ossUrl;

    const handleLoadedMetadata = () => {
      setDuration(formatAudioDuration(audio.duration));
    };

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    return () => {
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
    };
  }, [attachment.ossUrl]);

  return (
    <div className="rounded-2xl border border-red-100 bg-red-50 px-3 py-3">
      <div className="mb-2 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-500">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M12 16a4 4 0 0 0 4-4V7a4 4 0 1 0-8 0v5a4 4 0 0 0 4 4Z" strokeWidth="2" />
            <path d="M19 11a7 7 0 1 1-14 0M12 18v3M9 21h6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium text-gray-700">
            {attachment.fileName || "语音消息"}
          </div>
          <div className="text-[11px] text-gray-400">
            {duration ?? "语音附件"}
          </div>
        </div>
      </div>
      <audio controls src={attachment.ossUrl} className="h-10 w-full" />
    </div>
  );
}

function cleanModelOutput(raw: string): string {
  let text = raw;
  // // Complete <think>...</think> blocks (skip when inside backtick code spans)
  text = text.replace(/(?<!`)<think>[\s\S]*?<\/think>(?!`)/g, "");
  // // Incomplete <think> during streaming (unclosed, skip backtick-wrapped)
  text = text.replace(/(?<!`)<think>[\s\S]*$/g, "");
  // Incomplete <thi / <thin / <think at end of stream (tag not yet closed with >)
  text = text.replace(/<thi(?:n(?:k?)?)?$/g, "");
  // <answer> / </answer> tags (skip when inside backtick code spans)
  text = text.replace(/(?<!`)<\/?answer>(?!`)/g, "");
  // // Incomplete <answer or </answer at end of stream
  text = text.replace(/<\/?a(?:n(?:s(?:w(?:e(?:r?)?)?)?)?)?$/g, "");
  // Backtick-wrapped <br> tags (e.g. ``<br><br>``) → remove entirely
  text = text.replace(/`+\s*(?:<br\s*\/?>[\s]*)+`+/gi, "");
  // <br> → context-sensitive replacement
  // In table rows (lines starting with |), replace with space to preserve table syntax
  // Elsewhere, replace with newline
  text = text
    .split("\n")
    .map((line) =>
      /^\s*\|/.test(line)
        ? line.replace(/<br\s*\/?>/gi, " ")
        : line.replace(/<br\s*\/?>/gi, "\n")
    )
    .join("\n");
  return text.trim();
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);

  // Extract language from child <code> className (e.g. "language-python hljs")
  let language = "";
  let codeString = "";

  // Extract text content for copy
  const extractText = (node: ReactNode): string => {
    if (typeof node === "string") return node;
    if (typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(extractText).join("");
    if (node && typeof node === "object" && "props" in (node as unknown as Record<string, unknown>)) {
      return extractText((node as unknown as { props: { children?: ReactNode } }).props.children);
    }
    return "";
  };

  // children is typically a single <code> element
  if (
    children &&
    typeof children === "object" &&
    "props" in (children as unknown as Record<string, unknown>)
  ) {
    const codeEl = children as unknown as { props: { className?: string; children?: ReactNode } };
    const cls = codeEl.props.className || "";
    const match = cls.match(/language-(\w+)/);
    if (match) language = match[1];
    codeString = extractText(codeEl.props.children);
  }

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(codeString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [codeString]);

  return (
    <div className="md-code-block">
      <div className="md-code-header">
        <span className="md-code-lang">{language}</span>
        <button type="button" onClick={handleCopy} className="md-code-copy">
          {copied ? (
            <span className="flex items-center gap-1">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M5 13l4 4L19 7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              已复制
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <rect x="9" y="9" width="13" height="13" rx="2" strokeWidth="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" strokeWidth="2" />
              </svg>
              复制
            </span>
          )}
        </button>
      </div>
      <pre>{children}</pre>
    </div>
  );
}

export const MessageBubble = memo(function MessageBubble({ role, content, attachments, avatarId, agentName }: MessageBubbleProps) {
  const isUser = role === "user";
  const [copied, setCopied] = useState(false);

  // Defer content updates so React can keep the UI responsive during streaming
  const deferredContent = useDeferredValue(content);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "message.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const trimmedContent = cleanModelOutput(deferredContent);
  const imageAttachments = attachments?.filter(
    (a) => classifyAttachmentMediaType(a.mediaType) === "image"
  );
  const audioAttachments = attachments?.filter(
    (a) => classifyAttachmentMediaType(a.mediaType) === "audio"
  );
  const docAttachments = attachments?.filter(
    (a) => classifyAttachmentMediaType(a.mediaType) === "document"
  );

  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      {isUser ? (
        <div className="max-w-[80%]">
          <div className="rounded-2xl bg-white text-gray-800 overflow-hidden">
            {/* Image attachments — inside bubble */}
            {imageAttachments && imageAttachments.length > 0 && (
              <div className={cn("flex flex-wrap gap-1 p-1", !trimmedContent && !docAttachments?.length && !audioAttachments?.length && "pb-1.5")}>
                {imageAttachments.map((img) => (
                  <a
                    key={img.id}
                    href={img.ossUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.ossUrl}
                      alt={img.fileName}
                      className="max-w-[280px] max-h-[200px] object-cover"
                    />
                  </a>
                ))}
              </div>
            )}
            {audioAttachments && audioAttachments.length > 0 && (
              <div className={cn("space-y-2 px-3 pt-3", trimmedContent || docAttachments?.length ? "pb-1" : "pb-3")}>
                {audioAttachments.map((audio) => (
                  <AudioAttachmentCard key={audio.id} attachment={audio} />
                ))}
              </div>
            )}
            {/* Document cards — inside bubble */}
            {docAttachments && docAttachments.length > 0 && (
              <div className={cn("flex flex-wrap gap-2 px-3 pt-3", trimmedContent ? "pb-1" : "pb-3")}>
                {docAttachments.map((doc) => (
                  <a
                    key={doc.id}
                    href={doc.ossUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-xl bg-gray-50 border border-gray-100 px-3 py-2 hover:bg-gray-100 transition-colors no-underline"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 text-[11px] font-bold">
                      {getDocIcon(doc.mediaType, doc.fileName)}
                    </div>
                    <div className="min-w-0 max-w-[120px]">
                      <div className="text-[12px] text-gray-700 font-medium truncate">
                        {doc.fileName}
                      </div>
                      <div className="text-[11px] text-gray-400">
                        {getDocLabel(doc.mediaType)}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}
            {/* Message text */}
            {trimmedContent && (
              <div className="px-4 py-3">
                <p className="text-[16px] whitespace-pre-wrap">{trimmedContent}</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="group relative min-w-0 w-full flex gap-3">
          <AgentAvatar avatarId={avatarId} name={agentName} size={32} className="shrink-0 mt-1" />
          <div className="min-w-0 flex-1">
          <div className="md max-w-none w-full">
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeRaw, rehypeKatex, rehypeHighlight]}
              components={{
                table: ({ children, ...props }) => (
                  <div className="md-table-wrap">
                    <table {...props}>{children}</table>
                  </div>
                ),
                a: ({ children, ...props }) => (
                  <a {...props} target="_blank" rel="noopener noreferrer">{children}</a>
                ),
                pre: ({ children }) => (
                  <CodeBlock>{children}</CodeBlock>
                ),
              }}
            >
              {trimmedContent}
            </ReactMarkdown>
          </div>
          {/* Action buttons — visible on hover */}
          <div className="flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity print:hidden">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-[12px] text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            >
              {copied ? (
                <>
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path d="M5 13l4 4L19 7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  已复制
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <rect x="9" y="9" width="13" height="13" rx="2" strokeWidth="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" strokeWidth="2" />
                  </svg>
                  复制
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-[12px] text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M12 15V3m0 12-4-4m4 4 4-4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M2 17l.621 2.485A2 2 0 0 0 4.561 21H19.44a2 2 0 0 0 1.94-1.515L22 17" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              下载 MD
            </button>
          </div>
          </div>
        </div>
      )}
    </div>
  );
});
