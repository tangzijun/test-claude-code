"use client";

import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import { ChatInterface } from "./chat-interface";
import { ShareModeBar } from "./share-mode-bar";
import { ShareLinkDialog } from "./share-link-dialog";
import { AuthButton } from "@/components/auth/auth-button";
import { BalanceWarning } from "./balance-warning";
import { MODELS } from "@/lib/ai/models";
import type { UIMessage } from "ai";
import type { MessageAttachment } from "./message-bubble";

interface ConversationViewProps {
  conversationId: string;
  conversation: {
    title: string | null;
    skillId: string | null;
    model: string | null;
    orgId: string;
    agentId: string | null;
  };
  skill: { id: string; name: string; avatarId: string | null; jobTitle: string | null } | null;
  user: { id: string; name: string | null; image?: string | null; phoneNumber?: string | null };
  initialMessages: UIMessage[];
  attachmentsMap: Record<string, MessageAttachment[]>;
  modelOverride?: string;
}

export function ConversationView({
  conversationId,
  conversation,
  skill,
  user,
  initialMessages,
  attachmentsMap,
  modelOverride,
}: ConversationViewProps) {
  const [isShareMode, setIsShareMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<string>>(new Set());
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const currentMessages = useRef<UIMessage[]>(initialMessages);

  const handleEnterShareMode = useCallback(() => {
    // Select all messages by default
    const allIds = new Set(currentMessages.current.map((m) => m.id));
    setSelectedMessageIds(allIds);
    setIsShareMode(true);
  }, []);

  const handleExitShareMode = useCallback(() => {
    setIsShareMode(false);
    setSelectedMessageIds(new Set());
  }, []);

  const handleSelectAll = useCallback(() => {
    const allIds = new Set(currentMessages.current.map((m) => m.id));
    setSelectedMessageIds(allIds);
  }, []);

  const handleDeselectAll = useCallback(() => {
    setSelectedMessageIds(new Set());
  }, []);

  const handleToggleMessage = useCallback((messageId: string) => {
    setSelectedMessageIds((prev) => {
      const next = new Set(prev);
      if (next.has(messageId)) {
        next.delete(messageId);
      } else {
        next.add(messageId);
      }
      return next;
    });
  }, []);

  const handleMessagesChange = useCallback((msgs: UIMessage[]) => {
    currentMessages.current = msgs;
  }, []);

  const handleGenerateShare = useCallback(async () => {
    if (selectedMessageIds.size === 0) return;
    setIsGenerating(true);
    try {
      // Snapshot selected messages in display order
      const selected = currentMessages.current
        .filter((m) => selectedMessageIds.has(m.id))
        .map((m) => ({
          role: m.role,
          content:
            m.parts
              ?.filter((p): p is { type: "text"; text: string } => p.type === "text")
              .map((p) => p.text)
              .join("") || "",
        }));
      const res = await fetch("/api/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          messages: selected,
        }),
      });
      if (!res.ok) throw new Error("Failed to create share");
      const data = await res.json();
      setShareUrl(data.shareUrl);
      setShareDialogOpen(true);
      setIsShareMode(false);
      setSelectedMessageIds(new Set());
    } catch {
      // Could add toast error here
    } finally {
      setIsGenerating(false);
    }
  }, [conversationId, selectedMessageIds]);

  const handleDownloadPdf = useCallback(async () => {
    if (selectedMessageIds.size === 0) return;
    setIsDownloading(true);
    try {
      // html2canvas-pro supports oklch/lab/oklab natively (unlike html2canvas)
      const html2canvas = (await import("html2canvas-pro")).default;
      const { jsPDF } = await import("jspdf");

      // Build off-screen container
      const container = document.createElement("div");
      container.style.cssText =
        "position:fixed;left:-9999px;top:0;width:800px;background:#fff;padding:40px 48px;font-family:system-ui,-apple-system,'Noto Sans SC',sans-serif;";

      // Title
      const titleEl = document.createElement("div");
      titleEl.style.cssText =
        "font-size:20px;font-weight:600;color:#1e3048;margin-bottom:6px;";
      titleEl.textContent = conversation.title || "对话";
      container.appendChild(titleEl);

      // Skill + model info
      const infoParts: string[] = [];
      if (skill) infoParts.push(skill.name);
      if (conversation.model) {
        const label =
          MODELS.find((m) => m.value === conversation.model)?.label ??
          conversation.model;
        infoParts.push(label);
      }
      if (infoParts.length) {
        const infoEl = document.createElement("div");
        infoEl.style.cssText =
          "font-size:12px;color:#9ca3af;margin-bottom:24px;";
        infoEl.textContent = infoParts.join(" · ");
        container.appendChild(infoEl);
      } else {
        const spacer = document.createElement("div");
        spacer.style.marginBottom = "24px";
        container.appendChild(spacer);
      }

      // Clone selected messages (preserve DOM order)
      const allMsgEls = document.querySelectorAll<HTMLElement>("[data-message-id]");
      for (const el of allMsgEls) {
        const id = el.getAttribute("data-message-id");
        if (!id || !selectedMessageIds.has(id)) continue;
        const clone = el.cloneNode(true) as HTMLElement;
        // Remove share-mode checkbox
        const first = clone.firstElementChild;
        if (first instanceof HTMLElement && first.classList.contains("shrink-0")) {
          first.remove();
        }
        // Remove hover action buttons
        clone.querySelectorAll("[class*='opacity-0']").forEach((n) => n.remove());
        clone.style.marginBottom = "16px";
        container.appendChild(clone);
      }

      // Footer
      const footer = document.createElement("div");
      footer.style.cssText =
        "margin-top:32px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;text-align:center;";
      footer.textContent = "由数字分身生成";
      container.appendChild(footer);

      document.body.appendChild(container);

      // Render to canvas with html2canvas-pro (supports modern CSS colors)
      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        scrollY: 0,
      });

      document.body.removeChild(container);

      // Convert canvas to multi-page A4 PDF
      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      const pxW = canvas.width;
      const pxH = canvas.height;

      const pdfW = 210; // A4 mm
      const margin = 10;
      const contentW = pdfW - margin * 2;
      const contentH = (pxH / pxW) * contentW;

      const pageH = 297; // A4 mm
      const usableH = pageH - margin * 2;

      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

      if (contentH <= usableH) {
        // Fits on a single page
        pdf.addImage(imgData, "JPEG", margin, margin, contentW, contentH);
      } else {
        // Multi-page: slice the image across pages
        let remainH = contentH;
        let srcY = 0;
        let page = 0;
        while (remainH > 0) {
          if (page > 0) pdf.addPage();
          const sliceH = Math.min(usableH, remainH);
          const slicePxH = (sliceH / contentH) * pxH;

          // Create a slice canvas for this page
          const sliceCanvas = document.createElement("canvas");
          sliceCanvas.width = pxW;
          sliceCanvas.height = slicePxH;
          const ctx = sliceCanvas.getContext("2d")!;
          ctx.drawImage(canvas, 0, srcY, pxW, slicePxH, 0, 0, pxW, slicePxH);

          const sliceImg = sliceCanvas.toDataURL("image/jpeg", 0.95);
          pdf.addImage(sliceImg, "JPEG", margin, margin, contentW, sliceH);

          srcY += slicePxH;
          remainH -= sliceH;
          page++;
        }
      }

      pdf.save(`${conversation.title || "对话"}.pdf`);

      setIsShareMode(false);
      setSelectedMessageIds(new Set());
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setIsDownloading(false);
    }
  }, [selectedMessageIds, conversation.title, conversation.model, skill]);

  const handleExportImage = useCallback(async () => {
    if (selectedMessageIds.size === 0) return;
    setIsExportingImage(true);
    try {
      const html2canvas = (await import("html2canvas-pro")).default;

      const container = document.createElement("div");
      container.style.cssText =
        "position:fixed;left:-9999px;top:0;width:800px;background:#fff;padding:40px 48px;font-family:system-ui,-apple-system,'Noto Sans SC',sans-serif;";

      const titleEl = document.createElement("div");
      titleEl.style.cssText =
        "font-size:20px;font-weight:600;color:#1e3048;margin-bottom:6px;";
      titleEl.textContent = conversation.title || "对话";
      container.appendChild(titleEl);

      const infoParts: string[] = [];
      if (skill) infoParts.push(skill.name);
      if (conversation.model) {
        const label =
          MODELS.find((m) => m.value === conversation.model)?.label ??
          conversation.model;
        infoParts.push(label);
      }
      if (infoParts.length) {
        const infoEl = document.createElement("div");
        infoEl.style.cssText =
          "font-size:12px;color:#9ca3af;margin-bottom:24px;";
        infoEl.textContent = infoParts.join(" · ");
        container.appendChild(infoEl);
      } else {
        const spacer = document.createElement("div");
        spacer.style.marginBottom = "24px";
        container.appendChild(spacer);
      }

      const allMsgEls =
        document.querySelectorAll<HTMLElement>("[data-message-id]");
      for (const el of allMsgEls) {
        const id = el.getAttribute("data-message-id");
        if (!id || !selectedMessageIds.has(id)) continue;
        const clone = el.cloneNode(true) as HTMLElement;
        const first = clone.firstElementChild;
        if (
          first instanceof HTMLElement &&
          first.classList.contains("shrink-0")
        ) {
          first.remove();
        }
        clone.querySelectorAll("[class*='opacity-0']").forEach((n) => n.remove());
        clone.style.marginBottom = "16px";
        container.appendChild(clone);
      }

      const footer = document.createElement("div");
      footer.style.cssText =
        "margin-top:32px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;text-align:center;";
      footer.textContent = "由数字分身生成";
      container.appendChild(footer);

      document.body.appendChild(container);

      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        scrollY: 0,
      });

      document.body.removeChild(container);

      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `${conversation.title || "对话"}.png`;
      link.click();
    } catch (err) {
      console.error("Image export failed:", err);
    } finally {
      setIsExportingImage(false);
    }
  }, [selectedMessageIds, conversation.title, conversation.model, skill]);

  const title = conversation.title || "新对话";
  const displayTitle = title.length > 16 ? title.slice(0, 16) + "..." : title;
  const backHref = conversation.agentId
    ? `/orgs/${conversation.orgId}/agents/${conversation.agentId}`
    : `/orgs/${conversation.orgId}/agents`;

  return (
    <div className="relative flex h-dvh flex-1 flex-col overflow-hidden">
      {/* Gradient background */}
      <div className="fixed inset-0 -z-10 bg-gradient-to-br from-slate-100 via-blue-50/60 to-white">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 60% 50% at 50% 45%, rgba(186,210,235,0.35) 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Top bar */}
      <div className="shrink-0 z-10 flex items-center justify-between border-b border-gray-200/70 bg-white/60 px-4 py-3 backdrop-blur-sm">
        <Link
          href={backHref}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M15 18l-6-6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          返回
        </Link>

        <div className="flex flex-col items-center gap-1">
          <span className="text-sm font-medium text-gray-800 line-clamp-1">
            {displayTitle}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isShareMode ? (
            <button
              type="button"
              onClick={handleExitShareMode}
              className="text-sm text-gray-500 hover:text-gray-800 transition-colors"
            >
              取消分享
            </button>
          ) : (
            <button
              type="button"
              onClick={handleEnterShareMode}
              className="flex items-center gap-1 rounded-lg bg-black px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-900 transition-colors"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <polyline points="16 6 12 2 8 6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <line x1="12" y1="2" x2="12" y2="15" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              分享
            </button>
          )}
          <AuthButton user={user} />
        </div>
      </div>

      <BalanceWarning />

      {/* Chat interface */}
      <div className="flex flex-1 min-h-0 flex-col">
        <ChatInterface
          key={conversationId}
          conversationId={conversationId}
          skillId={conversation.skillId ?? undefined}
          avatarId={skill?.avatarId}
          agentName={skill?.name}
          initialMessages={initialMessages}
          initialAttachments={attachmentsMap}
          modelOverride={conversation.model ?? modelOverride}
          isShareMode={isShareMode}
          selectedMessageIds={selectedMessageIds}
          onToggleMessage={handleToggleMessage}
          onMessagesChange={handleMessagesChange}
        />
      </div>

      {/* Share mode bottom bar */}
      {isShareMode && (
        <ShareModeBar
          selectedCount={selectedMessageIds.size}
          totalCount={currentMessages.current.length}
          onCancel={handleExitShareMode}
          onGenerate={handleGenerateShare}
          onExportImage={handleExportImage}
          onDownloadPdf={handleDownloadPdf}
          onSelectAll={handleSelectAll}
          onDeselectAll={handleDeselectAll}
          isGenerating={isGenerating}
          isExportingImage={isExportingImage}
          isDownloading={isDownloading}
        />
      )}

      {/* Share link dialog */}
      <ShareLinkDialog
        open={shareDialogOpen}
        onOpenChange={setShareDialogOpen}
        shareUrl={shareUrl}
      />
    </div>
  );
}
