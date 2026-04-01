import OpenApiClient, {
  Config as OpenApiConfig,
  OpenApiRequest,
} from "@alicloud/openapi-client";
import * as $Util from "@alicloud/tea-util";

const NLS_META_DOMAIN = "nls-meta.cn-shanghai.aliyuncs.com";
const NLS_META_VERSION = "2019-02-28";
const NLS_CREATE_TOKEN_ACTION = "CreateToken";
const FLASH_RECOGNIZER_ENDPOINT =
  "https://nls-gateway-cn-shanghai.aliyuncs.com/stream/v1/FlashRecognizer";
const DEFAULT_SAMPLE_RATE = 16000;

type SupportedAliyunAudioFormat = "mp3" | "wav" | "mp4" | "aac" | "opus";

export type AudioTranscriptionInput = {
  fileName: string;
  mediaType: string;
  ossUrl?: string;
  buffer?: Buffer;
  sampleRate?: number;
};

type TokenResponse = {
  Token?: {
    Id?: string;
    ExpireTime?: number;
  };
  body?: {
    Token?: {
      Id?: string;
      ExpireTime?: number;
    };
  };
};

type TranscriptionDeps = {
  fetchImpl?: typeof fetch;
  getToken?: () => Promise<string>;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} environment variable is required`);
  }
  return value;
}

function getAliyunNlsAccessKeyId(): string {
  return (
    process.env.ALIYUN_NLS_ACCESS_KEY_ID ??
    requireEnv("ALIYUN_ACCESS_KEY_ID")
  );
}

function getAliyunNlsAccessKeySecret(): string {
  return (
    process.env.ALIYUN_NLS_ACCESS_KEY_SECRET ??
    requireEnv("ALIYUN_ACCESS_KEY_SECRET")
  );
}

function createNlsTokenClient(): OpenApiClient {
  return new OpenApiClient(
    new OpenApiConfig({
      accessKeyId: getAliyunNlsAccessKeyId(),
      accessKeySecret: getAliyunNlsAccessKeySecret(),
      endpoint: NLS_META_DOMAIN,
      protocol: "HTTPS",
      regionId: "cn-shanghai",
    })
  );
}

export function resolveAliyunAudioFormat(
  fileName: string,
  mediaType: string
): SupportedAliyunAudioFormat | null {
  const normalizedMediaType = mediaType.toLowerCase();
  const ext = fileName.toLowerCase().split(".").pop() ?? "";

  if (normalizedMediaType === "audio/mpeg") return "mp3";
  if (
    normalizedMediaType === "audio/wav" ||
    normalizedMediaType === "audio/x-wav"
  ) {
    return "wav";
  }
  if (normalizedMediaType === "audio/mp4" || normalizedMediaType === "video/mp4") {
    return "mp4";
  }
  if (normalizedMediaType === "audio/aac") return "aac";
  if (normalizedMediaType === "audio/opus" || normalizedMediaType === "audio/ogg") {
    return "opus";
  }

  switch (ext) {
    case "mp3":
      return "mp3";
    case "wav":
      return "wav";
    case "mp4":
    case "m4a":
      return "mp4";
    case "aac":
      return "aac";
    case "opus":
    case "ogg":
      return "opus";
    default:
      return null;
  }
}

export function extractAliyunFlashResultText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const map = payload as {
    flash_result?: {
      sentences?: Array<{ text?: string }>;
    };
    sentences?: Array<{ text?: string }>;
    text?: string;
  };

  const directText = map.text?.trim();
  if (directText) {
    return directText;
  }

  const sentences =
    map.flash_result?.sentences ?? map.sentences ?? [];
  const text = sentences
    .map((sentence) => sentence.text?.trim() ?? "")
    .filter(Boolean)
    .join("\n")
    .trim();

  return text || null;
}

export async function getAliyunNlsToken(): Promise<string> {
  const client = createNlsTokenClient();
  const runtime = new $Util.RuntimeOptions({});
  const response = (await client.doRPCRequest(
    NLS_CREATE_TOKEN_ACTION,
    NLS_META_VERSION,
    "HTTPS",
    "POST",
    "AK",
    "json",
    new OpenApiRequest({}),
    runtime
  )) as TokenResponse;

  const token = response.Token?.Id?.trim() ?? response.body?.Token?.Id?.trim();
  if (!token) {
    throw new Error("Aliyun NLS CreateToken returned an empty token");
  }

  return token;
}

export async function transcribeAudioViaAliyun(
  input: AudioTranscriptionInput,
  deps: TranscriptionDeps = {}
): Promise<string | null> {
  requireEnv("ALIYUN_NLS_APP_KEY");

  const format = resolveAliyunAudioFormat(input.fileName, input.mediaType);
  if (!format) {
    return null;
  }

  const getToken = deps.getToken ?? getAliyunNlsToken;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const token = await getToken();

  const url = new URL(FLASH_RECOGNIZER_ENDPOINT);
  url.searchParams.set("appkey", requireEnv("ALIYUN_NLS_APP_KEY"));
  url.searchParams.set("token", token);
  url.searchParams.set("format", format);
  url.searchParams.set(
    "sample_rate",
    String(input.sampleRate ?? DEFAULT_SAMPLE_RATE)
  );
  const hasOssUrl = Boolean(input.ossUrl);
  if (hasOssUrl) {
    url.searchParams.set("audio_address", input.ossUrl!);
  }

  if (!hasOssUrl && !input.buffer) {
    throw new Error("Aliyun transcription requires ossUrl or buffer");
  }

  const binaryBody = input.buffer
    ? (input.buffer.buffer.slice(
        input.buffer.byteOffset,
        input.buffer.byteOffset + input.buffer.byteLength
      ) as ArrayBuffer)
    : undefined;

  const requestInit: RequestInit = hasOssUrl
    ? {
        method: "POST",
        headers: {
          "Content-Type": "application/text",
        },
      }
    : {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
        },
        body: binaryBody
          ? new Blob([binaryBody], {
              type: "application/octet-stream",
            })
          : undefined,
      };

  const response = await fetchImpl(url, requestInit);

  if (!response.ok) {
    throw new Error(
      `Aliyun FlashRecognizer failed: ${response.status} ${response.statusText}`
    );
  }

  const payload = await response.json();
  return extractAliyunFlashResultText(payload);
}
