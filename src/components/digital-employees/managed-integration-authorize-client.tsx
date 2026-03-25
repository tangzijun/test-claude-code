"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import type { DigitalEmployeeToolDefinition } from "@/lib/digital-employees/tools/registry";

type SetupStatus = {
  installationState: "not_started" | "needs_config" | "needs_auth" | "ready" | "error";
  healthState: "unknown" | "ok" | "reauth_required" | "error";
  missingFields: string[];
  nextAction: "fill_config" | "open_oauth" | "recheck" | "none";
};

type LightweightToolDefinition = Pick<DigitalEmployeeToolDefinition, "toolKey" | "purpose">;

export function readAuthorizationGuidance(
  setupStatus: SetupStatus,
  lastError: string | null,
  authorizationError?: string | null
) {
  if (authorizationError) {
    return `外部授权返回了错误：${authorizationError}。请重新发起授权，或联系组织管理员检查当前集成配置。`;
  }

  if (setupStatus.installationState === "needs_config") {
    return `当前集成还缺少必要配置：${setupStatus.missingFields.join("、")}。请先返回上一页补全后再继续授权。`;
  }

  if (
    setupStatus.installationState === "needs_auth" ||
    setupStatus.healthState === "reauth_required"
  ) {
    return "当前集成配置已保存，下一步是完成外部授权。授权完成后，系统会刷新状态并允许启用工具。";
  }

  if (setupStatus.installationState === "error") {
    return lastError
      ? `最近一次状态检查失败：${lastError}。请完成授权后重新返回并重试。`
      : "最近一次状态检查失败。请完成授权后重新返回并重试。";
  }

  return "当前集成已经具备继续启用工具的条件，完成授权后会自动返回上一页。";
}

export function readAuthorizationScopeSummary(input: {
  tools: LightweightToolDefinition[];
  capabilityScope: string[];
}) {
  const toolLabelsByKey = new Map(
    input.tools.map((tool) => [tool.toolKey, tool.purpose || tool.toolKey] as const)
  );

  if (input.capabilityScope.length > 0) {
    return `当前已授予 ${input.capabilityScope.length} 个工具：${input.capabilityScope
      .map((toolKey) => toolLabelsByKey.get(toolKey) ?? toolKey)
      .join("、")}`;
  }

  return `授权完成后预计启用 ${input.tools.length} 个工具：${input.tools
    .map((tool) => tool.purpose || tool.toolKey)
    .join("、")}`;
}

export function readAuthorizationPrimaryActionLabel(
  authorizationCode?: string | null,
  authorizationError?: string | null
) {
  if (authorizationError) {
    return "返回上一页";
  }

  if (authorizationCode) {
    return "确认接收授权并返回";
  }

  return "完成授权并返回";
}

export function ManagedIntegrationAuthorizeClient({
  orgId,
  integrationKey,
  returnTo,
  integrationName,
  setupStatus,
  tools,
  capabilityScope,
  lastError,
  authorizationCode,
  authorizationError,
}: {
  orgId: string;
  integrationKey: string;
  returnTo: string;
  integrationName: string;
  setupStatus: SetupStatus;
  tools: DigitalEmployeeToolDefinition[];
  capabilityScope: string[];
  lastError: string | null;
  authorizationCode?: string | null;
  authorizationError?: string | null;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function completeAuthorization() {
    if (authorizationError) {
      router.push(returnTo);
      return;
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/orgs/${orgId}/managed-integrations/${integrationKey}/authorize`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            authorizationCode: authorizationCode ?? "authorized-via-console",
          }),
        }
      );

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "完成授权失败");
      }

      router.push(returnTo);
      router.refresh();
    } catch (authorizationError) {
      setError(authorizationError instanceof Error ? authorizationError.message : "完成授权失败");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl rounded-xl border bg-white p-8">
      <h1 className="text-2xl font-semibold">完成托管集成授权</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        当前流程会模拟一次受控授权回跳，用来验证托管集成的授权完成、状态刷新和回跳链路。
      </p>

      <div className="mt-6 rounded-lg border bg-slate-50 p-4 text-sm text-slate-700">
        <p>
          <span className="font-medium">集成：</span>
          {integrationName}
        </p>
        <p className="mt-1">
          <span className="font-medium">组织：</span>
          {orgId}
        </p>
        <p className="mt-1">
          <span className="font-medium">当前状态：</span>
          {setupStatus.installationState}
        </p>
        <p className="mt-1">
          <span className="font-medium">权限摘要：</span>
          {readAuthorizationScopeSummary({ tools, capabilityScope })}
        </p>
      </div>

      <div className="mt-4 rounded-lg border bg-blue-50 px-4 py-3 text-sm text-blue-900">
        {readAuthorizationGuidance(setupStatus, lastError, authorizationError)}
      </div>

      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="mt-6 flex items-center gap-3">
        <Button onClick={() => void completeAuthorization()} disabled={pending}>
          {pending
            ? "正在完成授权..."
            : readAuthorizationPrimaryActionLabel(authorizationCode, authorizationError)}
        </Button>
        <Button variant="outline" onClick={() => router.push(returnTo)} disabled={pending}>
          取消
        </Button>
      </div>
    </section>
  );
}
