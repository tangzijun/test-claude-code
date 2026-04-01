/**
 * Upload a file to the chat attachments API with progress tracking via XHR.
 * `conversationId` is optional — pass null for uploads before conversation creation.
 *
 * Sends the file as a raw binary body (application/octet-stream) with metadata
 * in query params, bypassing multipart/form-data parsing issues in Next.js + Bun.
 */
export interface UploadResult {
  id: string;
  fileName: string;
  mediaType: string;
  ossUrl: string;
  textUrl?: string;
}

export function uploadFile(
  file: File,
  conversationId: string | null,
  onProgress: (percent: number) => void
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    const params = new URLSearchParams({
      fileName: file.name,
      fileType: file.type,
    });
    if (conversationId) {
      params.set("conversationId", conversationId);
    }

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const percent = Math.round((e.loaded / e.total) * 100);
        onProgress(percent);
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

    xhr.open("POST", `/api/chat-attachments/upload?${params.toString()}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.send(file);
  });
}
