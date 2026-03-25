import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { ipWhitelist, systemSettings } from "@/lib/db/schema";

const CACHE_TTL_MS = 10_000; // 10 seconds

let cachedIps: Set<string> | null = null;
let cachedEnabled: boolean | null = null;
let cacheTimestamp = 0;

function normalizeIp(ip: string): string {
  if (ip === "::1") return "127.0.0.1";
  if (ip.startsWith("::ffff:")) return ip.slice(7);
  return ip;
}

async function loadCache() {
  const now = Date.now();
  if (cachedIps && cachedEnabled !== null && now - cacheTimestamp < CACHE_TTL_MS) {
    return;
  }

  const [rows, setting] = await Promise.all([
    db.select({ ip: ipWhitelist.ip }).from(ipWhitelist),
    db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, "ip_whitelist_enabled")),
  ]);

  cachedIps = new Set(rows.map((r) => normalizeIp(r.ip)));
  cachedEnabled = setting.length > 0 ? setting[0].value === "true" : false;
  cacheTimestamp = now;
}

export async function isIpWhitelistEnabled(): Promise<boolean> {
  await loadCache();
  return cachedEnabled!;
}

export async function isIpAllowed(rawIp: string): Promise<boolean> {
  await loadCache();
  // Whitelist disabled → allow all
  if (!cachedEnabled) return true;
  // Empty whitelist → deny all
  if (cachedIps!.size === 0) return false;
  const ip = normalizeIp(rawIp);
  return cachedIps!.has(ip);
}

export function invalidateIpCache(): void {
  cachedIps = null;
  cachedEnabled = null;
  cacheTimestamp = 0;
}
