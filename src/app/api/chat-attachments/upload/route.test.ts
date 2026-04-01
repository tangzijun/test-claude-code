import { afterEach, describe, expect, it, mock } from "bun:test";

function createSelectChain(result: unknown) {
  return {
    from() {
      return {
        where() {
          return {
            limit() {
              return Promise.resolve(result);
            },
            then(resolve: (value: unknown) => unknown) {
              return Promise.resolve(result).then(resolve);
            },
          };
        },
      };
    },
  };
}

describe("POST /api/chat-attachments/upload", () => {
  afterEach(() => {
    mock.restore();
  });

  it("accepts supported audio types and passes ossUrl into text extraction", async () => {
    const extractText = mock(async () => "hello from audio");
    const uploadToOSS = mock(async () => "https://oss.example.com/voice.mp3");
    const uploadTextToOSS = mock(async () => "https://oss.example.com/voice.txt");
    const inserted: unknown[] = [];

    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/chat/document-extractor", () => ({
      extractText,
    }));
    mock.module("@/lib/oss", () => ({
      uploadToOSS,
      uploadTextToOSS,
    }));
    mock.module("@/lib/db", () => ({
      db: {
        select() {
          return createSelectChain([]);
        },
        insert() {
          return {
            values(value: unknown) {
              inserted.push(value);
              return Promise.resolve();
            },
          };
        },
      },
    }));

    const { POST } = await import("@/app/api/chat-attachments/upload/route");

    const req = new Request(
      "http://localhost/api/chat-attachments/upload?fileName=voice.mp3&fileType=audio/mpeg",
      {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: Buffer.from("fake-audio"),
      }
    );

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.mediaType).toBe("audio/mpeg");
    expect(uploadToOSS).toHaveBeenCalledTimes(1);
    expect(extractText).toHaveBeenCalledWith(
      "voice.mp3",
      "audio/mpeg",
      Buffer.from("fake-audio"),
      "https://oss.example.com/voice.mp3"
    );
    expect(uploadTextToOSS).toHaveBeenCalledTimes(1);
    expect(inserted).toHaveLength(1);
  });

  it("rejects unsupported webm audio uploads", async () => {
    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));

    const { POST } = await import("@/app/api/chat-attachments/upload/route");

    const req = new Request(
      "http://localhost/api/chat-attachments/upload?fileName=voice.webm&fileType=audio/webm",
      {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: Buffer.from("fake-audio"),
      }
    );

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe("Unsupported file type");
  });

  it("accepts supported audio mime types that include codec parameters", async () => {
    const extractText = mock(async () => "hello from audio");
    const uploadToOSS = mock(async () => "https://oss.example.com/voice.mp4");
    const uploadTextToOSS = mock(async () => "https://oss.example.com/voice.txt");

    mock.module("@/lib/auth-server", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    mock.module("@/lib/chat/document-extractor", () => ({
      extractText,
    }));
    mock.module("@/lib/oss", () => ({
      uploadToOSS,
      uploadTextToOSS,
    }));
    mock.module("@/lib/db", () => ({
      db: {
        select() {
          return createSelectChain([]);
        },
        insert() {
          return {
            values() {
              return Promise.resolve();
            },
          };
        },
      },
    }));

    const { POST } = await import("@/app/api/chat-attachments/upload/route");

    const req = new Request(
      "http://localhost/api/chat-attachments/upload?fileName=voice.mp4&fileType=audio/mp4;codecs=opus",
      {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: Buffer.from("fake-audio"),
      }
    );

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.mediaType).toBe("audio/mp4");
    expect(extractText).toHaveBeenCalledWith(
      "voice.mp4",
      "audio/mp4",
      Buffer.from("fake-audio"),
      "https://oss.example.com/voice.mp4"
    );
  });
});
