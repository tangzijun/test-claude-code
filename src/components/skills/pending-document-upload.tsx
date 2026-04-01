"use client";

import { useState, useRef, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { type PendingDoc } from "@/hooks/use-documents";
import {
  uploadDocument,
  isAllowedDocType,
  ACCEPT_ATTR,
  getDocFileIcon,
} from "@/lib/skills/upload-document";

interface UploadingItem {
  tempId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  progress: number;
  status: "uploading" | "error";
}

interface PendingDocumentUploadProps {
  docs: PendingDoc[];
  onChange: (docs: PendingDoc[]) => void;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PendingDocumentUpload({ docs, onChange }: PendingDocumentUploadProps) {
  const [uploading, setUploading] = useState<UploadingItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  const docsRef = useRef(docs);
  useEffect(() => {
    docsRef.current = docs;
  });

  const startUploads = (files: File[]) => {
    for (const file of files) {
      if (!isAllowedDocType(file)) {
        toast.error(`${file.name}: 不支持的文件格式`);
        continue;
      }

      const tempId = crypto.randomUUID();
      setUploading((prev) => [
        ...prev,
        {
          tempId,
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
          progress: 0,
          status: "uploading",
        },
      ]);

      uploadDocument(file, null, (percent) => {
        setUploading((prev) =>
          prev.map((u) => (u.tempId === tempId ? { ...u, progress: percent } : u))
        );
      })
        .then((result) => {
          setUploading((prev) => prev.filter((u) => u.tempId !== tempId));
          onChange([...docsRef.current, { tempId, ...result }]);
          toast.success(`${file.name} 已上传`);
        })
        .catch(() => {
          setUploading((prev) =>
            prev.map((u) => (u.tempId === tempId ? { ...u, status: "error" } : u))
          );
          toast.error(`${file.name} 上传失败`);
          setTimeout(() => {
            setUploading((prev) => prev.filter((u) => u.tempId !== tempId));
          }, 3000);
        });
    }
  };

  const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    startUploads(files);
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current++;
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current--;
    if (dragCounter.current === 0) setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current = 0;
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    startUploads(files);
  };

  const handleRemove = (tempId: string) => {
    onChange(docsRef.current.filter((d) => d.tempId !== tempId));
  };

  const hasItems = docs.length > 0 || uploading.length > 0;

  return (
    <Card
      className={`relative transition-colors ${isDragging ? "border-blue-400 bg-blue-50/40" : ""}`}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl pointer-events-none">
          <div className="flex flex-col items-center gap-1 text-blue-500">
            <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            <span className="text-sm font-medium">释放文件以上传</span>
          </div>
        </div>
      )}

      <CardHeader>
        <CardTitle>知识库文档</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex items-center gap-3 cursor-pointer">
          <div className="flex h-9 shrink-0 items-center rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors hover:bg-accent">
            选择文件
          </div>
          <input
            type="file"
            accept={ACCEPT_ATTR}
            multiple
            onChange={handleSelect}
            className="sr-only"
          />
          <span className="text-xs text-muted-foreground">
            支持 PDF、Word、PPT、Excel、TXT、MD、JSON，最大 10MB，或拖拽到此处
          </span>
        </label>

        {!hasItems && (
          <p className="text-sm text-muted-foreground">
            暂无文档。上传文件来构建你的知识库。
          </p>
        )}

        {hasItems && (
          <div className="flex gap-2 flex-wrap">
            {uploading.map((item) => (
              <div
                key={item.tempId}
                className="relative group flex items-center gap-2 rounded-xl bg-gray-50 border border-gray-100 px-3 py-2"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 text-[11px] font-bold">
                  {getDocFileIcon(item.fileType, item.fileName)}
                </div>
                <div className="min-w-0 max-w-[120px]">
                  <div className="text-[12px] text-gray-700 font-medium truncate">
                    {item.fileName}
                  </div>
                  <div className="text-[11px] text-gray-400">
                    {item.status === "uploading"
                      ? `上传中 ${item.progress}%`
                      : "上传失败"}
                  </div>
                </div>
                {item.status === "uploading" && (
                  <div className="absolute bottom-0 left-0 right-0 h-[3px] rounded-b-xl overflow-hidden bg-gray-200">
                    <div
                      className="h-full bg-blue-500 transition-[width] duration-200"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}
                {item.status === "error" && (
                  <div className="absolute inset-0 rounded-xl bg-red-50/80 flex items-center justify-center">
                    <span className="text-[10px] text-red-500 font-medium">
                      失败
                    </span>
                  </div>
                )}
              </div>
            ))}

            {docs.map((doc) => (
              <div
                key={doc.tempId}
                className="relative group flex items-center gap-2 rounded-xl bg-gray-50 border border-gray-100 px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => handleRemove(doc.tempId)}
                  className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-gray-400 text-white flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity hover:bg-gray-600 z-10"
                >
                  &times;
                </button>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 text-[11px] font-bold">
                  {getDocFileIcon(doc.mediaType, doc.fileName)}
                </div>
                <div className="min-w-0 max-w-[120px]">
                  <div className="text-[12px] text-gray-700 font-medium truncate">
                    {doc.fileName}
                  </div>
                  <div className="text-[11px] text-gray-400">
                    {formatSize(doc.fileSize)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
