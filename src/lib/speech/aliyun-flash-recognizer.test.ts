import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import {
  extractAliyunFlashResultText,
  resolveAliyunAudioFormat,
  transcribeAudioViaAliyun,
} from "@/lib/speech/aliyun-flash-recognizer";

const ORIGINAL_ENV = {
  ALIYUN_ACCESS_KEY_ID: process.env.ALIYUN_ACCESS_KEY_ID,
  ALIYUN_ACCESS_KEY_SECRET: process.env.ALIYUN_ACCESS_KEY_SECRET,
  ALIYUN_NLS_APP_KEY: process.env.ALIYUN_NLS_APP_KEY,
};

describe("resolveAliyunAudioFormat", () => {
  it("maps audio/mpeg to mp3", () => {
    expect(resolveAliyunAudioFormat("voice.mp3", "audio/mpeg")).toBe("mp3");
  });

  it("prefers media type over file extension", () => {
    expect(resolveAliyunAudioFormat("voice.bin", "audio/wav")).toBe("wav");
  });

  it("returns null for unsupported webm", () => {
    expect(resolveAliyunAudioFormat("voice.webm", "audio/webm")).toBeNull();
  });
});

describe("extractAliyunFlashResultText", () => {
  it("returns the flash recognizer text field when present", () => {
    expect(extractAliyunFlashResultText({ flash_result: { sentences: [{ text: "你好" }, { text: "世界" }] } })).toBe("你好\n世界");
  });

  it("returns null when flash recognizer payload has no usable text", () => {
    expect(extractAliyunFlashResultText({ flash_result: { sentences: [] } })).toBeNull();
  });
});

describe("transcribeAudioViaAliyun", () => {
  beforeEach(() => {
    process.env.ALIYUN_ACCESS_KEY_ID = "ak";
    process.env.ALIYUN_ACCESS_KEY_SECRET = "secret";
    process.env.ALIYUN_NLS_APP_KEY = "appkey";
  });

  afterEach(() => {
    process.env.ALIYUN_ACCESS_KEY_ID = ORIGINAL_ENV.ALIYUN_ACCESS_KEY_ID;
    process.env.ALIYUN_ACCESS_KEY_SECRET = ORIGINAL_ENV.ALIYUN_ACCESS_KEY_SECRET;
    process.env.ALIYUN_NLS_APP_KEY = ORIGINAL_ENV.ALIYUN_NLS_APP_KEY;
    mock.restore();
  });

  it("throws a clear error when required env vars are missing", async () => {
    delete process.env.ALIYUN_NLS_APP_KEY;

    await expect(
      transcribeAudioViaAliyun({
        fileName: "voice.mp3",
        mediaType: "audio/mpeg",
        ossUrl: "https://example.com/voice.mp3",
      })
    ).rejects.toThrow("ALIYUN_NLS_APP_KEY");
  });

  it("returns null for unsupported audio formats without calling aliyun", async () => {
    const fetchImpl = mock(async () => {
      throw new Error("should not be called");
    });
    const getToken = mock(async () => "token");

    const result = await transcribeAudioViaAliyun(
      {
        fileName: "voice.webm",
        mediaType: "audio/webm",
        ossUrl: "https://example.com/voice.webm",
      },
      { fetchImpl, getToken }
    );

    expect(result).toBeNull();
    expect(getToken).not.toHaveBeenCalled();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("calls flash recognizer with audio_address and returns recognized text", async () => {
    const fetchImpl = mock(async (url: string | URL) => {
      expect(String(url)).toContain("/stream/v1/FlashRecognizer");
      expect(String(url)).toContain("appkey=appkey");
      expect(String(url)).toContain("token=test-token");
      expect(String(url)).toContain("format=mp3");
      expect(String(url)).toContain("sample_rate=16000");
      expect(String(url)).toContain(
        encodeURIComponent("https://example.com/voice.mp3")
      );

      return new Response(
        JSON.stringify({
          flash_result: {
            sentences: [{ text: "hello world" }],
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        }
      );
    });
    const getToken = mock(async () => "test-token");

    const result = await transcribeAudioViaAliyun(
      {
        fileName: "voice.mp3",
        mediaType: "audio/mpeg",
        ossUrl: "https://example.com/voice.mp3",
      },
      { fetchImpl, getToken }
    );

    expect(result).toBe("hello world");
    expect(getToken).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("returns null when aliyun responds with no text", async () => {
    const fetchImpl = mock(async () => {
      return new Response(
        JSON.stringify({
          flash_result: {
            sentences: [],
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        }
      );
    });

    const result = await transcribeAudioViaAliyun(
      {
        fileName: "voice.wav",
        mediaType: "audio/wav",
        ossUrl: "https://example.com/voice.wav",
      },
      { fetchImpl, getToken: async () => "test-token" }
    );

    expect(result).toBeNull();
  });

  it("sends binary audio as Uint8Array when ossUrl is unavailable", async () => {
    const fetchImpl = mock(async (_url: string | URL, init?: RequestInit) => {
      expect(init?.body).toBeInstanceOf(Blob);

      return new Response(
        JSON.stringify({
          flash_result: {
            sentences: [{ text: "binary path ok" }],
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        }
      );
    });

    const result = await transcribeAudioViaAliyun(
      {
        fileName: "voice.wav",
        mediaType: "audio/wav",
        buffer: Buffer.from("hello"),
      },
      { fetchImpl, getToken: async () => "test-token" }
    );

    expect(result).toBe("binary path ok");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe("getAliyunNlsToken", () => {
  beforeEach(() => {
    process.env.ALIYUN_ACCESS_KEY_ID = "ak";
    process.env.ALIYUN_ACCESS_KEY_SECRET = "secret";
    process.env.ALIYUN_NLS_APP_KEY = "appkey";
  });

  afterEach(() => {
    process.env.ALIYUN_ACCESS_KEY_ID = ORIGINAL_ENV.ALIYUN_ACCESS_KEY_ID;
    process.env.ALIYUN_ACCESS_KEY_SECRET = ORIGINAL_ENV.ALIYUN_ACCESS_KEY_SECRET;
    process.env.ALIYUN_NLS_APP_KEY = ORIGINAL_ENV.ALIYUN_NLS_APP_KEY;
    delete process.env.ALIYUN_NLS_ACCESS_KEY_ID;
    delete process.env.ALIYUN_NLS_ACCESS_KEY_SECRET;
    mock.restore();
  });

  it("builds an openapi client and reads the token from CreateToken response", async () => {
    process.env.ALIYUN_NLS_ACCESS_KEY_ID = "nls-ak";
    process.env.ALIYUN_NLS_ACCESS_KEY_SECRET = "nls-secret";

    const openApiClientModule = await import("@alicloud/openapi-client");
    const doRpcRequest = mock(async () => ({
      Token: {
        Id: "token-123",
        ExpireTime: 1234567890,
      },
    }));

    mock.module("@alicloud/openapi-client", () => ({
      ...openApiClientModule,
      default: class MockOpenApiClient {
        config: unknown;

        constructor(config: unknown) {
          this.config = config;
        }

        doRPCRequest = doRpcRequest;
      },
    }));

    const { getAliyunNlsToken: reloadedGetAliyunNlsToken } = await import(
      "@/lib/speech/aliyun-flash-recognizer"
    );
    const token = await reloadedGetAliyunNlsToken();

    expect(token).toBe("token-123");
    expect(doRpcRequest).toHaveBeenCalledTimes(1);
  });

  it("reads token from the nested body.Token shape returned by aliyun openapi client", async () => {
    process.env.ALIYUN_NLS_ACCESS_KEY_ID = "nls-ak";
    process.env.ALIYUN_NLS_ACCESS_KEY_SECRET = "nls-secret";

    const openApiClientModule = await import("@alicloud/openapi-client");
    const doRpcRequest = mock(async () => ({
      body: {
        Token: {
          Id: "nested-token-456",
          ExpireTime: 1234567890,
        },
      },
      statusCode: 200,
    }));

    mock.module("@alicloud/openapi-client", () => ({
      ...openApiClientModule,
      default: class MockOpenApiClient {
        config: unknown;

        constructor(config: unknown) {
          this.config = config;
        }

        doRPCRequest = doRpcRequest;
      },
    }));

    const { getAliyunNlsToken: reloadedGetAliyunNlsToken } = await import(
      "@/lib/speech/aliyun-flash-recognizer"
    );
    const token = await reloadedGetAliyunNlsToken();

    expect(token).toBe("nested-token-456");
    expect(doRpcRequest).toHaveBeenCalledTimes(1);
  });
});
