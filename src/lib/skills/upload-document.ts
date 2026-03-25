/**
 * Upload a skill document to the documents upload API with progress tracking via XHR.
 * `skillId` is optional — pass null for uploads before the skill is created.
 */

export const ALLOWED_DOC_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "application/json",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/msword",
]);

export const ACCEPT_ATTR =
  ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.json,application/pdf," +
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document," +
  "application/vnd.openxmlformats-officedocument.presentationml.presentation," +
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet," +
  "application/vnd.ms-excel," +
  "text/plain,text/markdown,application/json";

export function getDocFileIcon(type: string, name?: string): string {
  if (type === "application/pdf") return "PDF";
  if (type === "application/msword" || type.includes("wordprocessingml")) return "DOC";
  if (type.includes("presentationml")) return "PPT";
  if (type.includes("spreadsheetml") || type === "application/vnd.ms-excel") return "XLS";
  if (type === "application/json") return "JSON";
  if (type === "text/markdown" || type === "text/x-markdown" || name?.endsWith(".md")) return "MD";
  if (type === "text/plain" || name?.endsWith(".txt")) return "TXT";
  return "FILE";
}

export function isAllowedDocType(file: File): boolean {
  return (
    ALLOWED_DOC_TYPES.has(file.type) ||
    [".pdf", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx", ".txt", ".md", ".json"].some(
      (ext) => file.name.toLowerCase().endsWith(ext)
    )
  );
}

export interface DocumentUploadResult {
  fileName: string;
  fileUrl: string;
  textUrl: string | null;
  mediaType: string;
  fileSize: number;
}

export function uploadDocument(
  file: File,
  skillId: string | null,
  onProgress: (percent: number) => void
): Promise<DocumentUploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    const params = new URLSearchParams({
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
    });
    if (skillId) params.set("skillId", skillId);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error("Invalid response"));
        }
      } else {
        try {
          const body = JSON.parse(xhr.responseText);
          reject(new Error(body.error ?? `Upload failed: ${xhr.status}`));
        } catch {
          reject(new Error(`Upload failed: ${xhr.status}`));
        }
      }
    };

    xhr.onerror = () => reject(new Error("Network error"));

    xhr.open("POST", `/api/documents/upload?${params.toString()}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.send(file);
  });
}
