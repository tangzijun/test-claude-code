import OSS from "ali-oss";

let client: OSS | null = null;

function getClient(): OSS {
  if (!client) {
    client = new OSS({
      region: process.env.ALIYUN_OSS_REGION!,
      accessKeyId: process.env.ALIYUN_OSS_ACCESS_KEY_ID!,
      accessKeySecret: process.env.ALIYUN_OSS_ACCESS_KEY_SECRET!,
      bucket: process.env.ALIYUN_OSS_BUCKET!,
    });
  }
  return client;
}

/**
 * Upload a buffer to Alibaba Cloud OSS.
 * All uploaded files are placed under the "public/" prefix so they are
 * accessible without authentication (relies on bucket-level read policy).
 * Returns the public URL of the uploaded file.
 */
export async function uploadToOSS(
  key: string,
  buffer: Buffer,
  contentType?: string
): Promise<string> {
  const oss = getClient();
  const publicKey = key.startsWith("public/") ? key : `public/${key}`;
  const headers: Record<string, string> = {};
  if (contentType) headers["Content-Type"] = contentType;
  console.log(`[oss] uploadToOSS key="${publicKey}" size=${buffer.length} contentType=${contentType ?? "none"}`);
  const result = await oss.put(publicKey, buffer, { headers });
  console.log(`[oss] uploadToOSS done url="${result.url}"`);
  return result.url;
}

/**
 * Upload plain text as a UTF-8 .txt file to OSS.
 * Returns the public URL of the uploaded file.
 */
export async function uploadTextToOSS(
  key: string,
  text: string
): Promise<string> {
  const buffer = Buffer.from(text, "utf-8");
  return uploadToOSS(key, buffer, "text/plain; charset=utf-8");
}

/**
 * Delete an object from OSS by key.
 */
export async function deleteFromOSS(key: string): Promise<void> {
  const oss = getClient();
  await oss.delete(key);
}

/**
 * Extract the OSS key from a public URL.
 * e.g. "https://bucket.oss-cn.aliyuncs.com/foo/bar.txt" → "foo/bar.txt"
 */
export function ossUrlToKey(url: string): string {
  const parsed = new URL(url);
  // pathname starts with "/"
  return parsed.pathname.slice(1);
}
