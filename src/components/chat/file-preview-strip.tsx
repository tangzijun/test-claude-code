"use client";

import { useEffect, useState } from "react";
import { classifyAttachmentMediaType, formatAudioDuration } from "@/lib/chat/voice-utils";

export interface AttachedFile {
  id: string;
  file: File;
  preview?: string; // image data URL (local preview)
  attachmentId?: string; // DB record ID after upload
  ossUrl?: string; // OSS URL after upload
  textUrl?: string; // OSS URL of extracted text after upload
  progress?: number; // upload progress 0-100
  status: "uploading" | "ready" | "error";
}

interface FilePreviewStripProps {
  files: AttachedFile[];
  onRemove: (id: string) => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(type: string, name?: string) {
  if (type === "application/pdf") return "PDF";
  if (type.includes("wordprocessingml")) return "DOC";
  if (type.includes("presentationml")) return "PPT";
  if (type.includes("spreadsheetml") || type === "application/vnd.ms-excel") return "XLS";
  if (type === "application/json") return "JSON";
  if (type === "text/markdown" || name?.endsWith(".md")) return "MD";
  if (type === "text/plain" || name?.endsWith(".txt")) return "TXT";
  return "FILE";
}

function AudioPreviewMeta({ file, status, progress }: { file: File; status: AttachedFile["status"]; progress?: number }) {
  const [duration, setDuration] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    const audio = document.createElement("audio");
    audio.preload = "metadata";
    audio.src = objectUrl;

    const handleLoadedMetadata = () => {
      setDuration(formatAudioDuration(audio.duration));
      URL.revokeObjectURL(objectUrl);
    };

    const handleError = () => {
      URL.revokeObjectURL(objectUrl);
    };

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("error", handleError);

    return () => {
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("error", handleError);
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  if (status === "uploading") {
    return <>{progress != null ? `上传中 ${progress}%` : "上传中..."}</>;
  }

  return <>{duration ?? formatSize(file.size)}</>;
}

export function FilePreviewStrip({ files, onRemove }: FilePreviewStripProps) {
  if (files.length === 0) return null;

  return (
    <div className="flex gap-2 flex-wrap px-5 pt-3 pb-1">
      {files.map((f) => (
        <div
          key={f.id}
          className="relative group flex items-center gap-2 rounded-xl bg-gray-50 border border-gray-100 px-3 py-2"
        >
          {/* Remove button */}
          <button
            type="button"
            onClick={() => onRemove(f.id)}
            className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-gray-400 text-white flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity hover:bg-gray-600 z-10"
          >
            &times;
          </button>

          {classifyAttachmentMediaType(f.file.type) === "image" ? (
            // Image preview
            <div className="relative h-14 w-14 rounded-lg overflow-hidden bg-gray-100 shrink-0">
              {f.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={f.preview}
                  alt={f.file.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center">
                  <div className="h-5 w-5 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin" />
                </div>
              )}
              {/* Upload progress overlay for images */}
              {f.status === "uploading" && (
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <span className="text-[11px] font-medium text-white">
                    {f.progress != null ? `${f.progress}%` : "..."}
                  </span>
                </div>
              )}
            </div>
          ) : classifyAttachmentMediaType(f.file.type) === "audio" ? (
            <>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-500">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M12 16a4 4 0 0 0 4-4V7a4 4 0 1 0-8 0v5a4 4 0 0 0 4 4Z" strokeWidth="2" />
                  <path d="M19 11a7 7 0 1 1-14 0M12 18v3M9 21h6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div className="min-w-0 max-w-[140px]">
                <div className="text-[12px] text-gray-700 font-medium truncate">
                  {f.file.name}
                </div>
                <div className="text-[11px] text-gray-400">
                  <AudioPreviewMeta file={f.file} status={f.status} progress={f.progress} />
                </div>
              </div>
            </>
          ) : (
            // Document preview
            <>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 text-[11px] font-bold">
                {getFileIcon(f.file.type, f.file.name)}
              </div>
              <div className="min-w-0 max-w-[120px]">
                <div className="text-[12px] text-gray-700 font-medium truncate">
                  {f.file.name}
                </div>
                <div className="text-[11px] text-gray-400">
                  {f.status === "uploading"
                    ? f.progress != null
                      ? `上传中 ${f.progress}%`
                      : "上传中..."
                    : formatSize(f.file.size)}
                </div>
              </div>
            </>
          )}

          {/* Progress bar at the bottom */}
          {f.status === "uploading" && f.progress != null && (
            <div className="absolute bottom-0 left-0 right-0 h-[3px] rounded-b-xl overflow-hidden bg-gray-200">
              <div
                className="h-full bg-blue-500 transition-[width] duration-200"
                style={{ width: `${f.progress}%` }}
              />
            </div>
          )}

          {f.status === "error" && (
            <div className="absolute inset-0 rounded-xl bg-red-50/80 flex items-center justify-center">
              <span className="text-[10px] text-red-500 font-medium">
                失败
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
