import { describe, expect, it } from "bun:test";
import {
  buildAttachmentContextBlock,
  mergeAttachmentBlocksIntoParts,
} from "@/lib/chat/attachment-context";

describe("buildAttachmentContextBlock", () => {
  it("includes file name, source URL, and extracted text", () => {
    const block = buildAttachmentContextBlock({
      fileName: "report.png",
      ossUrl: "https://example.com/report.png",
      extractedText: "recognized text",
    });

    expect(block).toBe(
      "[文件: report.png]\n[原始文件URL: https://example.com/report.png]\nrecognized text"
    );
  });

  it("returns null when extracted text is empty", () => {
    const block = buildAttachmentContextBlock({
      fileName: "report.png",
      ossUrl: "https://example.com/report.png",
      extractedText: "   ",
    });

    expect(block).toBeNull();
  });

  it("builds non-empty parts for attachment-only messages", () => {
    const parts = mergeAttachmentBlocksIntoParts([
      "[文件: report.png]\n[原始文件URL: https://example.com/report.png]\nrecognized text",
    ]);

    expect(parts).toEqual([
      {
        type: "text",
        text: "[文件: report.png]\n[原始文件URL: https://example.com/report.png]\nrecognized text",
      },
    ]);
  });

  it("drops empty original text parts while preserving non-empty user text", () => {
    const parts = mergeAttachmentBlocksIntoParts(
      ["[文件: report.png]\n[原始文件URL: https://example.com/report.png]\nrecognized text"],
      [
        { type: "text", text: "   " },
        { type: "text", text: "请帮我总结" },
      ]
    );

    expect(parts).toEqual([
      {
        type: "text",
        text: "[文件: report.png]\n[原始文件URL: https://example.com/report.png]\nrecognized text",
      },
      { type: "text", text: "请帮我总结" },
    ]);
  });
});
