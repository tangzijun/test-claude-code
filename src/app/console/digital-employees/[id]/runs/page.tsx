export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { DigitalEmployeeRunList } from "@/components/digital-employees/digital-employee-run-list";
import {
  resolveDigitalEmployeeRunAttentionKind,
  resolveDigitalEmployeeRunDraftType,
  resolveDigitalEmployeeRunGovernanceKind,
  resolveDigitalEmployeeRunQuickView,
  resolveDigitalEmployeeRunTaskId,
  resolveDigitalEmployeeRunTriggerType,
  resolveDigitalEmployeeRunTruthState,
} from "@/lib/digital-employees/run-views";
import { listDigitalEmployeeRuns } from "@/lib/digital-employees/service";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    focusRun?: string;
    focusMemory?: string;
    focusMemoryView?: string;
    view?: string;
    attentionKind?: string;
    governanceKind?: string;
    truthState?: string;
    draftType?: string;
    triggerType?: string;
    taskId?: string;
  }>;
};

export default async function DigitalEmployeeRunsPage({
  params,
  searchParams,
}: PageProps) {
  const user = await getUser();
  if (!user) redirect("/auth/login");

  const { id } = await params;
  const {
    focusRun,
    focusMemory,
    focusMemoryView,
    view,
    attentionKind,
    governanceKind,
    truthState,
    draftType,
    triggerType,
    taskId,
  } =
    await searchParams;
  const result = await listDigitalEmployeeRuns(user.id, id);
  if (!result) redirect("/console/digital-employees");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">运行记录</h1>
        <p className="text-muted-foreground">
          当前数字员工的 Run 历史与 truth state 结果。
        </p>
      </div>

      <DigitalEmployeeRunList
        employeeId={id}
        referenceNowIso={new Date().toISOString()}
        runs={result.runs}
        focusedRunId={focusRun ?? null}
        focusedMemoryId={focusMemory ?? null}
        focusedMemoryView={focusMemoryView ?? null}
        initialQuickView={resolveDigitalEmployeeRunQuickView(view)}
        initialAttentionKind={resolveDigitalEmployeeRunAttentionKind(attentionKind)}
        initialGovernanceKind={resolveDigitalEmployeeRunGovernanceKind(
          governanceKind
        )}
        initialTruthState={resolveDigitalEmployeeRunTruthState(truthState)}
        initialDraftType={resolveDigitalEmployeeRunDraftType(draftType)}
        initialTriggerType={resolveDigitalEmployeeRunTriggerType(triggerType)}
        initialTaskId={resolveDigitalEmployeeRunTaskId(taskId)}
      />
    </div>
  );
}
