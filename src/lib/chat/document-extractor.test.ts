import { afterEach, describe, expect, it, mock, spyOn } from "bun:test";
import * as speechRecognizer from "@/lib/speech/aliyun-flash-recognizer";
import { extractText } from "@/lib/chat/document-extractor";

describe("extractText", () => {
  afterEach(() => {
    mock.restore();
  });

  it("routes audio attachments to aliyun transcription based on mediaType", async () => {
    const transcribeAudioViaAliyun = spyOn(
      speechRecognizer,
      "transcribeAudioViaAliyun"
    ).mockResolvedValue("transcribed audio");

    const result = await extractText(
      "voice.bin",
      "audio/mpeg",
      Buffer.from("audio")
    );

    expect(result).toBe("transcribed audio");
    expect(transcribeAudioViaAliyun).toHaveBeenCalledTimes(1);
    expect(transcribeAudioViaAliyun).toHaveBeenCalledWith({
      fileName: "voice.bin",
      mediaType: "audio/mpeg",
      buffer: Buffer.from("audio"),
      ossUrl: undefined,
    });
  });

  it("keeps plain text extraction behavior unchanged", async () => {
    const result = await extractText(
      "note.txt",
      "text/plain",
      Buffer.from("hello")
    );

    expect(result).toBe("hello");
  });
});
