function normalizeOrigin(origin: string): string | null {
  try {
    const url = new URL(origin.trim());
    return url.origin;
  } catch {
    return null;
  }
}

function buildLocalDevOrigins(origin: string): string[] {
  const url = new URL(origin);
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  const protocol = url.protocol;

  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
    return [`${protocol}//localhost:${port}`, `${protocol}//127.0.0.1:${port}`];
  }

  return [origin];
}

export function resolveTrustedOrigins(options?: {
  trustedOrigins?: string | undefined;
  betterAuthUrl?: string | undefined;
  requestOrigin?: string | undefined;
}): string[] {
  const configuredValues = [
    options?.trustedOrigins,
    options?.betterAuthUrl,
    options?.requestOrigin,
  ]
    .filter(Boolean)
    .flatMap((value) => value!.split(","));

  const configuredOrigins = (configuredValues.length
    ? configuredValues
    : ["http://localhost:3008"])
    .map((value) => value.trim())
    .filter(Boolean)
    .map(normalizeOrigin)
    .filter((value): value is string => Boolean(value));

  const expandedOrigins = configuredOrigins.flatMap(buildLocalDevOrigins);

  return [...new Set(expandedOrigins)];
}
