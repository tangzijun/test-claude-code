export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { DigitalEmployeeTaskList } from "@/components/digital-employees/digital-employee-task-list";
import {
  resolveDigitalEmployeeTaskAttentionKind,
  resolveDigitalEmployeeTaskFocusId,
  resolveDigitalEmployeeTaskQuickView,
} from "@/lib/digital-employees/task-views";
import { listDigitalEmployeeTasks } from "@/lib/digital-employees/service";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    view?: string;
    attentionKind?: string;
    focusTask?: string;
  }>;
};

export default async function DigitalEmployeeTasksPage({
  params,
  searchParams,
}: PageProps) {
  const user = await getUser();
  if (!user) redirect("/auth/login");

  const { id } = await params;
  const { view, attentionKind, focusTask } = await searchParams;
  const result = await listDigitalEmployeeTasks(user.id, id);
  if (!result) redirect("/console/digital-employees");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">长期任务</h1>
        <p className="text-muted-foreground">
          当前数字员工已存在的长期任务列表。
        </p>
      </div>

      <DigitalEmployeeTaskList
        employeeId={id}
        initialAttentionKind={resolveDigitalEmployeeTaskAttentionKind(attentionKind)}
        initialFocusedTaskId={resolveDigitalEmployeeTaskFocusId(focusTask)}
        initialQuickView={resolveDigitalEmployeeTaskQuickView(view)}
        isAdmin={result.viewer.isAdmin}
        tasks={result.tasks}
      />
    </div>
  );
}
