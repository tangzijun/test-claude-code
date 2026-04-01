"use client";

import { useState, useCallback } from "react";
import { MessageBubble, type MessageAttachment } from "./message-bubble";

interface SharedMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface SharedChatViewProps {
  title: string | null;
  skillName: string | null;
  model: string | null;
  messages: SharedMessage[];
  attachments: Record<string, MessageAttachment[]>;
}

export function SharedChatView({
  title,
  skillName,
  model,
  messages,
  attachments,
}: SharedChatViewProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isExportingImage, setIsExportingImage] = useState(false);

  const buildExportContainer = useCallback(() => {
    const container = document.createElement("div");
    container.style.cssText =
      "position:fixed;left:-9999px;top:0;width:800px;background:#fff;padding:40px 48px;font-family:system-ui,-apple-system,'Noto Sans SC',sans-serif;";

    const titleEl = document.createElement("div");
    titleEl.style.cssText =
      "font-size:20px;font-weight:600;color:#1e3048;margin-bottom:6px;";
    titleEl.textContent = title || "分享的对话";
    container.appendChild(titleEl);

    const infoParts: string[] = [];
    if (skillName) infoParts.push(skillName);
    if (model) infoParts.push(model);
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
      document.querySelectorAll<HTMLElement>(".message-bubble-wrapper");
    for (const el of allMsgEls) {
      const clone = el.cloneNode(true) as HTMLElement;
      clone.querySelectorAll("[class*='opacity-0']").forEach((n) => n.remove());
      clone.style.marginBottom = "16px";
      container.appendChild(clone);
    }

    const footer = document.createElement("div");
    footer.style.cssText =
      "margin-top:32px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;text-align:center;";
    footer.textContent = "由数字分身生成";
    container.appendChild(footer);

    return container;
  }, [title, skillName, model]);

  const renderExportCanvas = useCallback(async () => {
    const html2canvas = (await import("html2canvas-pro")).default;
    const container = buildExportContainer();
    document.body.appendChild(container);

    try {
      return await html2canvas(container, {
        scale: 2,
        useCORS: true,
        scrollY: 0,
      });
    } finally {
      document.body.removeChild(container);
    }
  }, [buildExportContainer]);

  const handleExportImage = useCallback(async () => {
    setIsExportingImage(true);
    try {
      const canvas = await renderExportCanvas();
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = `${title || "分享的对话"}.png`;
      link.click();
    } catch (err) {
      console.error("Image export failed:", err);
    } finally {
      setIsExportingImage(false);
    }
  }, [renderExportCanvas, title]);

  const handleDownloadPdf = useCallback(async () => {
    setIsDownloading(true);
    try {
      const { jsPDF } = await import("jspdf");
      const canvas = await renderExportCanvas();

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
        pdf.addImage(imgData, "JPEG", margin, margin, contentW, contentH);
      } else {
        let remainH = contentH;
        let srcY = 0;
        let page = 0;
        while (remainH > 0) {
          if (page > 0) pdf.addPage();
          const sliceH = Math.min(usableH, remainH);
          const slicePxH = (sliceH / contentH) * pxH;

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

      pdf.save(`${title || "分享的对话"}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setIsDownloading(false);
    }
  }, [renderExportCanvas, title]);
  return (
    <div className="shared-chat-root relative flex h-dvh flex-col overflow-hidden">
      {/* Gradient background */}
      <div className="shared-chat-bg fixed inset-0 -z-10 bg-gradient-to-br from-slate-100 via-blue-50/60 to-white">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 60% 50% at 50% 45%, rgba(186,210,235,0.35) 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Top bar */}
      <div className="shared-chat-topbar shrink-0 z-10 flex items-center justify-between px-4 py-3 backdrop-blur-sm bg-white/60 border-b border-white/40 shadow-sm">
        <div className="w-[100px]" />
        <div className="flex flex-col items-center gap-1">
          <span className="text-sm font-medium text-gray-800 line-clamp-1">
            {title || "分享的对话"}
          </span>
          <div className="flex items-center gap-1.5">
            {skillName && (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-500 px-2.5 py-0.5 text-[12px] font-medium text-white">
                <svg className="h-3 w-3 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
                </svg>
                {skillName}
              </span>
            )}
            {model && (
              <span className="text-[12px] text-gray-400 font-medium">
                {model}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={handleExportImage}
            disabled={isExportingImage || isDownloading}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-gray-600 hover:text-gray-800 hover:bg-white/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M3.75 19.5h16.5a.75.75 0 0 0 .75-.75V5.25a.75.75 0 0 0-.75-.75H3.75a.75.75 0 0 0-.75.75v13.5c0 .414.336.75.75.75Z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="m3 16.5 4.72-4.72a.75.75 0 0 1 1.06 0l3.44 3.44a.75.75 0 0 0 1.06 0l2.22-2.22a.75.75 0 0 1 1.06 0L21 17.25" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M14.25 8.25h.008v.008h-.008V8.25Z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {isExportingImage ? "生成中..." : "导出图片"}
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isDownloading || isExportingImage}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-gray-600 hover:text-gray-800 hover:bg-white/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M12 15V3m0 12-4-4m4 4 4-4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M2 17l.621 2.485A2 2 0 0 0 4.561 21H19.44a2 2 0 0 0 1.94-1.515L22 17" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {isDownloading ? "生成中..." : "下载 PDF"}
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="shared-chat-messages flex-1 min-h-0 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-[790px] space-y-4">
          {messages.map((message) => (
            <div key={message.id} className="message-bubble-wrapper">
              <MessageBubble
                role={message.role}
                content={message.content}
                attachments={attachments[message.id]}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3 border-t border-gray-100 print:hidden">
        <span className="text-[12px] text-gray-400">
          由数字分身生成的分享对话
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportImage}
            disabled={isExportingImage || isDownloading}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M3.75 19.5h16.5a.75.75 0 0 0 .75-.75V5.25a.75.75 0 0 0-.75-.75H3.75a.75.75 0 0 0-.75.75v13.5c0 .414.336.75.75.75Z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="m3 16.5 4.72-4.72a.75.75 0 0 1 1.06 0l3.44 3.44a.75.75 0 0 0 1.06 0l2.22-2.22a.75.75 0 0 1 1.06 0L21 17.25" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M14.25 8.25h.008v.008h-.008V8.25Z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {isExportingImage ? "生成中..." : "导出图片"}
          </button>
        </div>
      </div>
    </div>
  );
}
