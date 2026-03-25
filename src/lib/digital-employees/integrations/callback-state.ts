import { createHmac, timingSafeEqual } from "node:crypto";

type ManagedIntegrationCallbackState = {
  integrationKey: string;
  orgId: string;
  returnTo: string;
};

type ManagedIntegrationSignedCallbackState = ManagedIntegrationCallbackState & {
  exp: number;
};

const DEFAULT_CALLBACK_STATE_TTL_MS = 10 * 60 * 1000;

function toBase64Url(input: string | Buffer) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input: string) {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return Buffer.from(padded, "base64");
}

function readManagedIntegrationCallbackSecret() {
  return (
    process.env.MANAGED_INTEGRATION_CALLBACK_SECRET ||
    process.env.BETTER_AUTH_SECRET ||
    "development-managed-integration-callback-secret"
  );
}

function signManagedIntegrationCallbackPayload(payload: string) {
  return toBase64Url(
    createHmac("sha256", readManagedIntegrationCallbackSecret()).update(payload).digest()
  );
}

export function encodeManagedIntegrationCallbackState(
  input: ManagedIntegrationCallbackState,
  options?: {
    nowMs?: number;
    ttlMs?: number;
  }
) {
  const nowMs = options?.nowMs ?? Date.now();
  const ttlMs = options?.ttlMs ?? DEFAULT_CALLBACK_STATE_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({
      ...input,
      exp: nowMs + ttlMs,
    } satisfies ManagedIntegrationSignedCallbackState),
    "utf8"
  );
  const encodedPayload = toBase64Url(payload);
  const signature = signManagedIntegrationCallbackPayload(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

export function decodeManagedIntegrationCallbackState(
  input: string,
  options?: {
    nowMs?: number;
  }
) {
  try {
    const [payload, signature] = input.split(".");
    if (!payload || !signature) {
      return null;
    }

    const expectedSignature = signManagedIntegrationCallbackPayload(payload);
    const signatureBuffer = Buffer.from(signature, "utf8");
    const expectedSignatureBuffer = Buffer.from(expectedSignature, "utf8");
    if (
      signatureBuffer.length !== expectedSignatureBuffer.length ||
      !timingSafeEqual(signatureBuffer, expectedSignatureBuffer)
    ) {
      return null;
    }

    const parsed = JSON.parse(
      fromBase64Url(payload).toString("utf8")
    ) as Partial<ManagedIntegrationSignedCallbackState>;

    if (
      typeof parsed.integrationKey !== "string" ||
      parsed.integrationKey.length === 0 ||
      typeof parsed.orgId !== "string" ||
      parsed.orgId.length === 0 ||
      typeof parsed.returnTo !== "string" ||
      parsed.returnTo.length === 0 ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    const nowMs = options?.nowMs ?? Date.now();
    if (parsed.exp <= nowMs) {
      return null;
    }

    return {
      integrationKey: parsed.integrationKey,
      orgId: parsed.orgId,
      returnTo: parsed.returnTo,
    } satisfies ManagedIntegrationCallbackState;
  } catch {
    return null;
  }
}
