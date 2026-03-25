export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { DigitalEmployeeMemoryPreview } from "@/components/digital-employees/digital-employee-memory-preview";
import { ManagedIntegrationPanel } from "@/components/digital-employees/managed-integration-panel";
import { DigitalEmployeePersonaEditor } from "@/components/digital-employees/persona-editor";
import { DigitalEmployeeToolList } from "@/components/digital-employees/digital-employee-tool-list";
import {
  getDigitalEmployeeDetail,
  listDigitalEmployeeMemories,
} from "@/lib/digital-employees/service";
import {
  DEFAULT_DIGITAL_EMPLOYEE_TOOL_KEYS,
  resolveDigitalEmployeeToolPromptContexts,
} from "@/lib/digital-employees/tools/registry";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams?: Promise<{
    integrationKey?: string;
    toolKey?: string;
  }>;
};

export default async function DigitalEmployeeDetailPage({
  params,
  searchParams,
}: PageProps) {
  const user = await getUser();
  if (!user) redirect("/auth/login");

  const { id } = await params;
  const selection = (await searchParams) ?? {};
  const detail = await getDigitalEmployeeDetail(user.id, id);
  if (!detail) redirect("/console/digital-employees");
  const memoryResult = await listDigitalEmployeeMemories(user.id, id, 3, {
    includeInvalidated: false,
  });
  const tools = resolveDigitalEmployeeToolPromptContexts([
    ...DEFAULT_DIGITAL_EMPLOYEE_TOOL_KEYS,
  ]);

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{detail.employee.name}</h1>
          <p className="text-muted-foreground">{detail.persona.identity}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/digital-employees/${detail.employee.id}/chat`}
            className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700"
          >
            进入对话
          </Link>
          <Link
            href={`/console/digital-employees/${detail.employee.id}/tasks`}
            className="rounded-lg border px-4 py-2 text-sm font-medium"
          >
            查看任务
          </Link>
          <Link
            href={`/console/digital-employees/${detail.employee.id}/memories`}
            className="rounded-lg border px-4 py-2 text-sm font-medium"
          >
            查看记忆
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-white p-6">
          <h2 className="text-lg font-semibold">Persona</h2>
          <div className="mt-4 space-y-3 text-sm">
            <p>
              <span className="font-medium">身份：</span>
              {detail.persona.identity}
            </p>
            <p>
              <span className="font-medium">职责：</span>
              {detail.persona.responsibilities.join(" / ")}
            </p>
            <p>
              <span className="font-medium">关注重点：</span>
              {detail.persona.focusAreas.join(" / ")}
            </p>
          </div>
        </section>

        <section className="rounded-xl border bg-white p-6">
          <h2 className="text-lg font-semibold">管理视图</h2>
          <div className="mt-4 space-y-3 text-sm">
            <p>
              <span className="font-medium">创建者：</span>
              {detail.creatorName}
            </p>
            <p>
              <span className="font-medium">当前查看者是否管理员：</span>
              {detail.viewer.isAdmin ? "是" : "否"}
            </p>
            <p>
              <span className="font-medium">能力：</span>
              {detail.viewer.capabilities.join(" / ")}
            </p>
          </div>
        </section>
      </div>

      {detail.viewer.isAdmin ? (
        <>
          <DigitalEmployeePersonaEditor
            employeeId={detail.employee.id}
            initialIdentity={detail.persona.identity}
            initialResponsibilities={detail.persona.responsibilities}
            initialFocusAreas={detail.persona.focusAreas}
          />
          {detail.viewer.canManageIntegrations ? (
            <ManagedIntegrationPanel
              orgId={detail.employee.orgId}
              employeeId={detail.employee.id}
              selectedIntegrationKey={selection.integrationKey}
              selectedToolKey={selection.toolKey}
            />
          ) : null}
        </>
      ) : null}

      <DigitalEmployeeToolList tools={tools} />

      <DigitalEmployeeMemoryPreview
        employeeId={detail.employee.id}
        memories={memoryResult?.memories ?? []}
      />
    </div>
  );
}
