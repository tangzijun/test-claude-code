"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  appendManagedIntegrationCallbackContext,
  buildManagedIntegrationCallbackHref,
} from "@/lib/digital-employees/integrations/callback-contract";
import type {
  DigitalEmployeeToolBindingStatus,
  DigitalEmployeeToolExecutionPolicy,
  DigitalEmployeeToolTriggerPolicy,
} from "@/lib/digital-employees/tool-governance";
import type { DigitalEmployeeMarketplaceIntegration } from "@/lib/digital-employees/tools/marketplace";
import type { DigitalEmployeeToolDefinition } from "@/lib/digital-employees/tools/registry";

type SetupField = {
  key: string;
  label: string;
  type: "text" | "secret" | "url" | "select";
  required: boolean;
};

type SetupStatus = {
  installationState: "not_started" | "needs_config" | "needs_auth" | "ready" | "error";
  healthState: "unknown" | "ok" | "reauth_required" | "error";
  missingFields: string[];
  nextAction: "fill_config" | "open_oauth" | "recheck" | "none";
  actionLabel?: string;
  actionUrl?: string | null;
};

type IntegrationInstallation = {
  id: string;
  orgId: string;
  integrationKey: string;
  status: "active" | "disabled" | "error";
  authMode: "oauth" | "app" | "webhook" | "service_account";
  config: Record<string, unknown>;
  capabilityScope: string[];
  healthState: "ok" | "reauth_required" | "error";
  lastError: string | null;
};

type ManagedIntegrationRecord = {
  integration: DigitalEmployeeMarketplaceIntegration;
  descriptor: {
    integrationKey: string;
    displayName: string;
    authMode: "oauth" | "app" | "webhook" | "service_account";
  };
  tools: DigitalEmployeeToolDefinition[];
  setupSchema: {
    fields: SetupField[];
  };
  setupStatus: SetupStatus;
  installation: IntegrationInstallation | null;
};

type ToolBindingRecord = {
  id: string;
  employeeId: string;
  installationId: string;
  toolKey: string;
  status: DigitalEmployeeToolBindingStatus;
  executionPolicy: DigitalEmployeeToolExecutionPolicy;
  triggerPolicy: DigitalEmployeeToolTriggerPolicy;
};

type ServiceBindingRecord = {
  id: string;
  employeeId: string;
  orgId: string;
  integrationKey: string;
  status: "enabled" | "disabled";
};

type SetupStepStatus = "pending" | "current" | "done";

type SetupStep = {
  key: "config" | "auth" | "recheck" | "binding";
  label: string;
  status: SetupStepStatus;
};

type PrimaryAction =
  | { kind: "save"; label: string }
  | { kind: "recheck"; label: string }
  | { kind: "link"; label: string; href: string };

export function buildSetupFormState(integrations: ManagedIntegrationRecord[]) {
  return Object.fromEntries(
    integrations.map((record) => [
      record.integration.integrationKey,
      Object.fromEntries(
        record.setupSchema.fields.map((field) => [
          field.key,
          typeof record.installation?.config[field.key] === "string"
            ? (record.installation?.config[field.key] as string)
            : "",
        ])
      ),
    ])
  ) as Record<string, Record<string, string>>;
}

export function readManagedIntegrationConfigFields(fields: SetupField[]) {
  return fields.filter((field) => field.type !== "url");
}

export function readManagedIntegrationConfigSummary(
  fields: SetupField[],
  config: Record<string, unknown> | null | undefined
) {
  const visibleFields = readManagedIntegrationConfigFields(fields);
  const filledCount = visibleFields.filter((field) => {
    const value = config?.[field.key];
    return typeof value === "string" && value.trim().length > 0;
  }).length;

  return `已填写 ${filledCount} / ${visibleFields.length} 项企业配置`;
}

export function readSetupTone(setupStatus: SetupStatus) {
  if (setupStatus.installationState === "ready") {
    return "bg-emerald-100 text-emerald-800";
  }

  if (setupStatus.installationState === "error") {
    return "bg-red-100 text-red-800";
  }

  return "bg-amber-100 text-amber-800";
}

export function readSetupGuidance(
  setupStatus: SetupStatus,
  lastError: string | null
) {
  if (setupStatus.installationState === "ready") {
    return "集成配置和授权已就绪，可以为当前数字员工启用具体工具。";
  }

  if (setupStatus.nextAction === "fill_config") {
    return `先填写并保存必填配置项：${setupStatus.missingFields.join("、")}。`;
  }

  if (setupStatus.nextAction === "open_oauth" || setupStatus.healthState === "reauth_required") {
    return "当前集成需要重新授权，完成外部授权后再回来重新检查。";
  }

  if (setupStatus.installationState === "error") {
    return lastError
      ? `配置已经保存，但当前状态异常。请修正问题后重新检查。最近错误：${lastError}`
      : "配置已经保存，但当前状态异常。请修正问题后重新检查。";
  }

  return "保存配置后执行重新检查，确认安装状态已经变为就绪。";
}

export function isBindingAvailable(setupStatus: SetupStatus) {
  return setupStatus.installationState === "ready" && setupStatus.healthState === "ok";
}

export function readPrimaryAction(setupStatus: SetupStatus): PrimaryAction | null {
  if (setupStatus.actionLabel && setupStatus.actionUrl) {
    return {
      kind: "link",
      label: setupStatus.actionLabel,
      href: setupStatus.actionUrl,
    };
  }

  if (setupStatus.nextAction === "fill_config") {
    return {
      kind: "save",
      label: "保存配置",
    };
  }

  if (setupStatus.nextAction === "recheck") {
    return {
      kind: "recheck",
      label: "重新检查",
    };
  }

  return null;
}

export function resolvePrimaryActionHref(
  href: string,
  context: {
    orgId: string;
    employeeId?: string;
    returnTo?: string;
    integrationKey?: string | null;
  }
) {
  const url = new URL(href, "https://managed-integration.local");
  const returnTo =
    context.returnTo ??
    (context.employeeId
      ? `/console/digital-employees/${context.employeeId}`
      : "/console/org-account/managed-integrations");

  if (context.integrationKey) {
    if (href.startsWith("/console/managed-integrations/")) {
      return buildManagedIntegrationCallbackHref({
        integrationKey: context.integrationKey,
        orgId: context.orgId,
        returnTo,
      });
    }

    return appendManagedIntegrationCallbackContext(href, {
      integrationKey: context.integrationKey,
      orgId: context.orgId,
      returnTo,
    });
  }

  url.searchParams.set("orgId", context.orgId);
  url.searchParams.set("returnTo", returnTo);

  return `${url.pathname}${url.search}`;
}

export function buildSetupSteps(setupStatus: SetupStatus): SetupStep[] {
  if (setupStatus.installationState === "ready" && setupStatus.healthState === "ok") {
    return [
      { key: "config", label: "填写配置", status: "done" },
      { key: "auth", label: "完成授权", status: "done" },
      { key: "recheck", label: "重新检查", status: "done" },
      { key: "binding", label: "启用工具", status: "current" },
    ];
  }

  if (setupStatus.nextAction === "open_oauth" || setupStatus.installationState === "needs_auth") {
    return [
      { key: "config", label: "填写配置", status: "done" },
      { key: "auth", label: "完成授权", status: "current" },
      { key: "recheck", label: "重新检查", status: "pending" },
      { key: "binding", label: "启用工具", status: "pending" },
    ];
  }

  if (setupStatus.nextAction === "recheck") {
    return [
      { key: "config", label: "填写配置", status: "done" },
      { key: "auth", label: "完成授权", status: "done" },
      { key: "recheck", label: "重新检查", status: "current" },
      { key: "binding", label: "启用工具", status: "pending" },
    ];
  }

  return [
    { key: "config", label: "填写配置", status: "current" },
    { key: "auth", label: "完成授权", status: "pending" },
    { key: "recheck", label: "重新检查", status: "pending" },
    { key: "binding", label: "启用工具", status: "pending" },
  ];
}

export function readBindingSummary(binding: ToolBindingRecord | undefined) {
  if (!binding || binding.status === "disabled") {
    return "未启用";
  }

  return binding.executionPolicy === "draft_only" ? "仅草稿" : "已启用执行";
}

export function isEmployeeServiceBindingEnabled(binding: ServiceBindingRecord | undefined) {
  return binding?.status === "enabled";
}

export function shouldExpandManagedIntegrationTools(input: {
  integrationKey: string;
  expanded: boolean;
  selectedIntegrationKey?: string;
  selectedToolKey?: string;
}) {
  if (input.expanded) {
    return true;
  }

  return (
    input.selectedIntegrationKey === input.integrationKey &&
    Boolean(input.selectedToolKey)
  );
}

export function readManagedIntegrationSelectionGuidance({
  selectedIntegrationKey,
  selectedToolKey,
  integrationKey,
}: {
  selectedIntegrationKey?: string;
  selectedToolKey?: string;
  integrationKey: string;
}) {
  if (!selectedIntegrationKey || selectedIntegrationKey !== integrationKey || !selectedToolKey) {
    return null;
  }

  return `当前正在引导启用 ${selectedToolKey}，请先完成集成配置和授权，再选择执行策略。`;
}

export function shouldExpandManagedIntegrationConfig(
  setupStatus: SetupStatus,
  hasDirtyConfig: boolean,
  manuallyExpanded: boolean
) {
  if (manuallyExpanded || hasDirtyConfig) {
    return true;
  }

  return !(setupStatus.installationState === "ready" && setupStatus.healthState === "ok");
}

export function ManagedIntegrationPanel({
  orgId,
  employeeId,
  returnTo,
  selectedIntegrationKey,
  selectedToolKey,
}: {
  orgId: string;
  employeeId?: string;
  returnTo?: string;
  selectedIntegrationKey?: string;
  selectedToolKey?: string;
}) {
  const [integrations, setIntegrations] = useState<ManagedIntegrationRecord[]>([]);
  const [bindings, setBindings] = useState<ToolBindingRecord[]>([]);
  const [serviceBindings, setServiceBindings] = useState<ServiceBindingRecord[]>([]);
  const [formValues, setFormValues] = useState<Record<string, Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [expandedConfigKeys, setExpandedConfigKeys] = useState<Record<string, boolean>>({});
  const [expandedToolKeys, setExpandedToolKeys] = useState<Record<string, boolean>>({});

  const bindingsByToolKey = useMemo(
    () => new Map(bindings.map((binding) => [binding.toolKey, binding])),
    [bindings]
  );
  const serviceBindingsByIntegrationKey = useMemo(
    () => new Map(serviceBindings.map((binding) => [binding.integrationKey, binding])),
    [serviceBindings]
  );
  async function loadData() {
    setLoading(true);
    setError(null);

    try {
      const [integrationsResponse, bindingsResponse, serviceBindingsResponse] = await Promise.all([
        fetch(`/api/orgs/${orgId}/managed-integrations`, {
          method: "GET",
          cache: "no-store",
        }),
        employeeId
          ? fetch(`/api/orgs/${orgId}/managed-integrations/bindings/${employeeId}`, {
              method: "GET",
              cache: "no-store",
            })
          : Promise.resolve(
            new Response(JSON.stringify({ bindings: [] }), {
              headers: { "Content-Type": "application/json" },
            })
            ),
        employeeId
          ? fetch(`/api/orgs/${orgId}/managed-integrations/service-bindings/${employeeId}`, {
              method: "GET",
              cache: "no-store",
            })
          : Promise.resolve(
              new Response(JSON.stringify({ bindings: [] }), {
                headers: { "Content-Type": "application/json" },
              })
            ),
      ]);

      if (!integrationsResponse.ok || !bindingsResponse.ok || !serviceBindingsResponse.ok) {
        throw new Error("加载集成工具配置失败");
      }

      const integrationsData = (await integrationsResponse.json()) as {
        integrations: ManagedIntegrationRecord[];
      };
      const bindingsData = (await bindingsResponse.json()) as {
        bindings: ToolBindingRecord[];
      };
      const serviceBindingsData = (await serviceBindingsResponse.json()) as {
        bindings: ServiceBindingRecord[];
      };

      setIntegrations(integrationsData.integrations);
      setBindings(bindingsData.bindings);
      setServiceBindings(serviceBindingsData.bindings);
      setFormValues(buildSetupFormState(integrationsData.integrations));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [employeeId, orgId]);

  function updateField(integrationKey: string, fieldKey: string, value: string) {
    setFormValues((current) => ({
      ...current,
      [integrationKey]: {
        ...(current[integrationKey] ?? {}),
        [fieldKey]: value,
      },
    }));
  }

  function toggleConfigEditor(integrationKey: string) {
    setExpandedConfigKeys((current) => ({
      ...current,
      [integrationKey]: !current[integrationKey],
    }));
  }

  function toggleToolsPanel(integrationKey: string) {
    setExpandedToolKeys((current) => ({
      ...current,
      [integrationKey]: !current[integrationKey],
    }));
  }

  async function saveInstallation(record: ManagedIntegrationRecord) {
    setPendingKey(`${record.integration.integrationKey}:save`);
    setError(null);

    try {
      const response = await fetch(
        `/api/orgs/${orgId}/managed-integrations/${record.integration.integrationKey}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            authMode: record.descriptor.authMode,
            config: formValues[record.integration.integrationKey] ?? {},
          }),
        }
      );

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "保存配置失败");
      }

      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存配置失败");
    } finally {
      setPendingKey(null);
    }
  }

  async function recheckInstallation(integrationKey: string) {
    setPendingKey(`${integrationKey}:recheck`);
    setError(null);

    try {
      const response = await fetch(`/api/orgs/${orgId}/managed-integrations/${integrationKey}`, {
        method: "POST",
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "重新检查失败");
      }

      await loadData();
    } catch (recheckError) {
      setError(recheckError instanceof Error ? recheckError.message : "重新检查失败");
    } finally {
      setPendingKey(null);
    }
  }

  async function saveBinding(input: {
    installationId: string;
    toolKey: string;
    status: DigitalEmployeeToolBindingStatus;
    executionPolicy: DigitalEmployeeToolExecutionPolicy;
    triggerPolicy: DigitalEmployeeToolTriggerPolicy;
  }) {
    setPendingKey(`${input.toolKey}:binding`);
    setError(null);

    try {
      const response = await fetch(
        `/api/orgs/${orgId}/managed-integrations/bindings/${employeeId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        }
      );

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "保存工具绑定失败");
      }

      const payload = (await response.json()) as {
        employeeId: string;
        installationId: string;
        toolKey: string;
        status: DigitalEmployeeToolBindingStatus;
        executionPolicy: DigitalEmployeeToolExecutionPolicy;
        triggerPolicy: DigitalEmployeeToolTriggerPolicy;
      };

      setBindings((current) => {
        const next = current.filter((binding) => binding.toolKey !== payload.toolKey);

        next.unshift({
          id: current.find((binding) => binding.toolKey === payload.toolKey)?.id ?? payload.toolKey,
          employeeId: payload.employeeId,
          installationId: payload.installationId,
          toolKey: payload.toolKey,
          status: payload.status,
          executionPolicy: payload.executionPolicy,
          triggerPolicy: payload.triggerPolicy,
        });

        return next;
      });
      toast.success(input.status === "enabled" ? "工具已启用" : "工具已停用");
    } catch (bindingError) {
      const message = bindingError instanceof Error ? bindingError.message : "保存工具绑定失败";
      setError(message);
      toast.error(message);
    } finally {
      setPendingKey(null);
    }
  }

  async function saveServiceBinding(input: {
    integrationKey: string;
    status: "enabled" | "disabled";
  }) {
    setPendingKey(`${input.integrationKey}:service-binding`);
    setError(null);

    try {
      const response = await fetch(
        `/api/orgs/${orgId}/managed-integrations/service-bindings/${employeeId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        }
      );

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "保存服务启用状态失败");
      }

      const payload = (await response.json()) as {
        employeeId: string;
        orgId: string;
        integrationKey: string;
        status: "enabled" | "disabled";
      };

      setServiceBindings((current) => {
        const next = current.filter(
          (binding) => binding.integrationKey !== payload.integrationKey
        );

        next.unshift({
          id:
            current.find((binding) => binding.integrationKey === payload.integrationKey)?.id ??
            payload.integrationKey,
          employeeId: payload.employeeId,
          orgId: payload.orgId,
          integrationKey: payload.integrationKey,
          status: payload.status,
        });

        return next;
      });
      toast.success(input.status === "enabled" ? "MCP 服务已启用" : "MCP 服务已停用");
    } catch (bindingError) {
      const message =
        bindingError instanceof Error ? bindingError.message : "保存服务启用状态失败";
      setError(message);
      toast.error(message);
    } finally {
      setPendingKey(null);
    }
  }

  if (loading) {
    return (
      <section id="managed-integrations" className="scroll-mt-24 rounded-xl border bg-white p-6">
        <h2 className="text-lg font-semibold">托管集成工具</h2>
        <p className="mt-3 text-sm text-muted-foreground">正在加载集成配置...</p>
      </section>
    );
  }

  return (
    <section
      id="managed-integrations"
      className="scroll-mt-24 rounded-xl border bg-white p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">MCP工具</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {employeeId
              ? "先完成托管集成服务级配置与授权，再为当前数字员工开放具体工具。"
              : "先在企业范围内完成托管集成服务级配置与授权。数字员工级工具启用仍在各自详情页中完成。"}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => startTransition(() => void loadData())}
          disabled={pendingKey !== null}
        >
          刷新
        </Button>
      </div>

      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="mt-5 space-y-4">
        {integrations.length === 0 ? (
          <div className="rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground">
            当前还没有可用的 MCP 服务目录。请先由超管在平台后台录入 MCP 服务。
          </div>
        ) : null}
        {integrations.map((record) => {
          const serviceBinding = serviceBindingsByIntegrationKey.get(
            record.integration.integrationKey
          );
          const isToolsExpanded = shouldExpandManagedIntegrationTools({
            integrationKey: record.integration.integrationKey,
            expanded: Boolean(expandedToolKeys[record.integration.integrationKey]),
            selectedIntegrationKey,
            selectedToolKey,
          });

          return (
          <div key={record.integration.integrationKey} className="rounded-lg border bg-slate-50 p-4">
            {(() => {
              const guidance = readManagedIntegrationSelectionGuidance({
                selectedIntegrationKey,
                selectedToolKey,
                integrationKey: record.integration.integrationKey,
              });

              if (!guidance) {
                return null;
              }

              return (
                <div className="mb-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
                  {guidance}
                </div>
              );
            })()}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {record.integration.displayName}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${readSetupTone(
                      record.setupStatus
                    )}`}
                  >
                    {record.setupStatus.installationState}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {record.integration.description}
                </p>
                {employeeId && !isBindingAvailable(record.setupStatus) ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    请先到企业账户页完成配置与授权。
                  </p>
                ) : null}
              </div>
              <div className="flex items-center self-center gap-2">
                {!employeeId
                  ? (() => {
                      const primaryAction = readPrimaryAction(record.setupStatus);

                      if (primaryAction?.kind === "link") {
                        return (
                          <Button size="sm" asChild>
                            <a
                              href={resolvePrimaryActionHref(primaryAction.href, {
                                orgId,
                                employeeId,
                                returnTo,
                                integrationKey: record.integration.integrationKey,
                              })}
                            >
                              {primaryAction.label}
                            </a>
                          </Button>
                        );
                      }

                      if (primaryAction?.kind === "save") {
                        return (
                          <Button
                            size="sm"
                            onClick={() => void saveInstallation(record)}
                            disabled={pendingKey === `${record.integration.integrationKey}:save`}
                          >
                            {primaryAction.label}
                          </Button>
                        );
                      }

                      if (primaryAction?.kind === "recheck") {
                        return (
                          <Button
                            size="sm"
                            onClick={() => void recheckInstallation(record.integration.integrationKey)}
                            disabled={pendingKey === `${record.integration.integrationKey}:recheck`}
                          >
                            {primaryAction.label}
                          </Button>
                        );
                      }

                      return null;
                    })()
                  : null}
                {!employeeId ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void recheckInstallation(record.integration.integrationKey)}
                    disabled={pendingKey === `${record.integration.integrationKey}:recheck`}
                  >
                    刷新状态
                  </Button>
                ) : (
                  <>
                    {pendingKey === `${record.integration.integrationKey}:service-binding` ? (
                      <Loader2Icon className="h-4 w-4 animate-spin text-muted-foreground" />
                    ) : null}
                    <Switch
                      checked={isEmployeeServiceBindingEnabled(serviceBinding)}
                      aria-label={`${record.integration.displayName} 服务开关`}
                      disabled={
                        !isBindingAvailable(record.setupStatus) ||
                        pendingKey === `${record.integration.integrationKey}:service-binding`
                      }
                      onCheckedChange={(checked) =>
                        void saveServiceBinding({
                          integrationKey: record.integration.integrationKey,
                          status: checked ? "enabled" : "disabled",
                        })
                      }
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="px-2"
                      onClick={() => toggleToolsPanel(record.integration.integrationKey)}
                      aria-label={isToolsExpanded ? "收起工具列表" : "展开工具列表"}
                    >
                      <span className="text-sm">{isToolsExpanded ? "▾" : "▸"}</span>
                    </Button>
                  </>
                )}
              </div>
            </div>

            {employeeId ? null : (
              <>
                {(() => {
                  const visibleFields = readManagedIntegrationConfigFields(record.setupSchema.fields);
                  const currentValues = formValues[record.integration.integrationKey] ?? {};
                  const persistedConfig = record.installation?.config ?? null;
                  const hasDirtyConfig = visibleFields.some((field) => {
                    const currentValue =
                      typeof currentValues[field.key] === "string" ? currentValues[field.key] : "";
                    const persistedValue =
                      typeof persistedConfig?.[field.key] === "string"
                        ? String(persistedConfig[field.key])
                        : "";
                    return currentValue !== persistedValue;
                  });
                  const isExpanded = shouldExpandManagedIntegrationConfig(
                    record.setupStatus,
                    hasDirtyConfig,
                    Boolean(expandedConfigKeys[record.integration.integrationKey])
                  );

                  if (!isExpanded) {
                    return (
                      <div className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium text-slate-900">企业配置摘要</div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              {readManagedIntegrationConfigSummary(visibleFields, persistedConfig)}
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => toggleConfigEditor(record.integration.integrationKey)}
                          >
                            重新配置
                          </Button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 md:col-span-2">
                        <div>
                          <div className="text-sm font-medium text-slate-900">企业配置</div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            只需填写当前企业自己的凭证和密钥。服务地址等平台配置已预置。
                          </div>
                        </div>
                        {record.setupStatus.installationState === "ready" &&
                        record.setupStatus.healthState === "ok" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleConfigEditor(record.integration.integrationKey)}
                          >
                            收起
                          </Button>
                        ) : null}
                      </div>
                      {visibleFields.map((field) => (
                        <div
                          key={`${record.integration.integrationKey}-${field.key}`}
                          className="space-y-1.5"
                        >
                          <Label htmlFor={`${record.integration.integrationKey}-${field.key}`}>
                            {field.label}
                            {field.required ? " *" : ""}
                          </Label>
                          <Input
                            id={`${record.integration.integrationKey}-${field.key}`}
                            type={field.type === "secret" ? "password" : "text"}
                            value={currentValues[field.key] ?? ""}
                            onChange={(event) =>
                              updateField(
                                record.integration.integrationKey,
                                field.key,
                                event.target.value
                              )
                            }
                            placeholder={field.key}
                          />
                        </div>
                      ))}
                    </div>
                  );
                })()}
                <div className="mt-4 space-y-2 text-sm text-slate-700">
                  <div className="flex flex-wrap gap-2">
                    {buildSetupSteps(record.setupStatus).map((step) => (
                      <span
                        key={`${record.integration.integrationKey}-${step.key}`}
                        className={
                          step.status === "done"
                            ? "rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800"
                            : step.status === "current"
                              ? "rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-800"
                              : "rounded-full bg-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                        }
                      >
                        {step.label}
                      </span>
                    ))}
                  </div>
                  <p>
                    <span className="font-medium">下一步：</span>
                    {record.setupStatus.nextAction}
                  </p>
                  <p>
                    <span className="font-medium">缺失字段：</span>
                    {record.setupStatus.missingFields.length > 0
                      ? record.setupStatus.missingFields.join("、")
                      : "无"}
                  </p>
                  <p>
                    <span className="font-medium">当前授权范围：</span>
                    {record.installation?.capabilityScope.length
                      ? record.installation.capabilityScope.join(" / ")
                      : "未授权"}
                  </p>
                  <p>
                    <span className="font-medium">引导提示：</span>
                    {readSetupGuidance(record.setupStatus, record.installation?.lastError ?? null)}
                  </p>
                  {record.installation?.lastError ? (
                    <p className="text-red-700">
                      <span className="font-medium">最近错误：</span>
                      {record.installation.lastError}
                    </p>
                  ) : null}
                </div>
              </>
            )}

            <div className={isToolsExpanded ? "mt-4 space-y-2 border-t pt-4" : ""}>
              {record.tools.length === 0 ? (
                <p className="text-sm text-muted-foreground">当前集成还没有注册可用工具。</p>
              ) : !isToolsExpanded ? null : (
                record.tools.map((tool) => {
                  const binding = bindingsByToolKey.get(tool.toolKey);
                  const installationId = record.installation?.id;
                  const bindingDisabled =
                    !installationId ||
                    !isBindingAvailable(record.setupStatus) ||
                    !isEmployeeServiceBindingEnabled(serviceBinding);
                  const isSelectedTool =
                    selectedIntegrationKey === record.integration.integrationKey &&
                    selectedToolKey === tool.toolKey;

                  return (
                    <div
                      key={tool.toolKey}
                      className={`rounded-md border px-4 py-3 ${
                        isSelectedTool ? "border-blue-300 bg-blue-50" : "bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900">{tool.purpose}</div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {tool.whenToUse || tool.toolKey}
                          </p>
                          {!employeeId ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              完成配置后，请前往数字员工详情页启用此工具。
                            </p>
                          ) : bindingDisabled ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {isBindingAvailable(record.setupStatus)
                                ? "请先启用上方服务开关。"
                                : "企业侧服务尚未就绪，请先到企业账户页完成配置与授权。"}
                            </p>
                          ) : null}
                        </div>
                        {employeeId ? (
                          <div className="flex items-center gap-2">
                            {pendingKey === `${tool.toolKey}:binding` ? (
                              <Loader2Icon className="h-4 w-4 animate-spin text-muted-foreground" />
                            ) : null}
                            <Switch
                              checked={binding?.status === "enabled"}
                              aria-label={`${tool.purpose} 工具开关`}
                              disabled={bindingDisabled || pendingKey === `${tool.toolKey}:binding`}
                              onCheckedChange={(checked) =>
                                installationId
                                  ? void saveBinding({
                                      installationId,
                                      toolKey: tool.toolKey,
                                      status: checked ? "enabled" : "disabled",
                                      executionPolicy:
                                        checked
                                          ? (binding?.executionPolicy ?? "allow_execute")
                                          : (binding?.executionPolicy ?? "allow_execute"),
                                      triggerPolicy: binding?.triggerPolicy ?? "runtime_allowed",
                                    })
                                  : undefined
                              }
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          );
        })}
      </div>
    </section>
  );
}
