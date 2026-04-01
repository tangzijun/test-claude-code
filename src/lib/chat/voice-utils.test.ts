import { describe, expect, it } from "bun:test";
import {
  classifyAttachmentMediaType,
  formatAudioDuration,
  getPreferredRecordingMimeType,
} from "@/lib/chat/voice-utils";

describe("getPreferredRecordingMimeType", () => {
  it("picks the first supported non-webm recording format", () => {
    const supported = new Set(["audio/webm", "audio/mp4", "audio/wav"]);

    const result = getPreferredRecordingMimeType((mimeType) =>
      supported.has(mimeType)
    );

    expect(result).toBe("audio/mp4");
  });

  it("returns null when only webm is available", () => {
    const supported = new Set(["audio/webm"]);

    const result = getPreferredRecordingMimeType((mimeType) =>
      supported.has(mimeType)
    );

    expect(result).toBeNull();
  });
});

describe("classifyAttachmentMediaType", () => {
  it("classifies audio attachments separately from documents", () => {
    expect(classifyAttachmentMediaType("audio/mpeg")).toBe("audio");
    expect(classifyAttachmentMediaType("image/png")).toBe("image");
    expect(classifyAttachmentMediaType("application/pdf")).toBe("document");
  });
});

describe("formatAudioDuration", () => {
  it("formats short durations as mm:ss", () => {
    expect(formatAudioDuration(9)).toBe("00:09");
    expect(formatAudioDuration(65)).toBe("01:05");
  });

  it("returns null for invalid durations", () => {
    expect(formatAudioDuration(Number.NaN)).toBeNull();
    expect(formatAudioDuration(-1)).toBeNull();
  });
});
