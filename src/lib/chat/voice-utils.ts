const PREFERRED_RECORDING_MIME_TYPES = [
  "audio/mp4",
  "audio/wav",
  "audio/mpeg",
  "audio/aac",
  "audio/ogg;codecs=opus",
  "audio/ogg",
] as const;

export function getPreferredRecordingMimeType(
  isTypeSupported: (mimeType: string) => boolean
): string | null {
  for (const mimeType of PREFERRED_RECORDING_MIME_TYPES) {
    if (isTypeSupported(mimeType)) {
      return mimeType;
    }
  }

  return null;
}

export function classifyAttachmentMediaType(
  mediaType: string
): "image" | "audio" | "document" {
  if (mediaType.startsWith("image/")) {
    return "image";
  }
  if (mediaType.startsWith("audio/")) {
    return "audio";
  }
  return "document";
}

export function formatAudioDuration(seconds: number): string | null {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return null;
  }

  const totalSeconds = Math.round(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds
  ).padStart(2, "0")}`;
}
