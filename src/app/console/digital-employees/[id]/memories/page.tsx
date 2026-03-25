export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { resolveDigitalEmployeeMemoryQuickView } from "@/lib/digital-employees/memory-views";
import {
  DigitalEmployeeMemoryList,
} from "@/components/digital-employees/digital-employee-memory-list";
import { listDigitalEmployeeMemories } from "@/lib/digital-employees/service";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    view?: string;
    focusMemory?: string;
  }>;
};

export default async function DigitalEmployeeMemoriesPage({
  params,
  searchParams,
}: PageProps) {
  const user = await getUser();
  if (!user) redirect("/auth/login");

  const { id } = await params;
  const { view, focusMemory } = await searchParams;
  const result = await listDigitalEmployeeMemories(user.id, id);
  if (!result) redirect("/console/digital-employees");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">长期记忆</h1>
        <p className="text-muted-foreground">
          当前数字员工沉淀下来的结构化长期记忆。
        </p>
      </div>

      <DigitalEmployeeMemoryList
        employeeId={id}
        canManageMemories={result.viewer.capabilities.includes("memory_manage")}
        initialQuickView={resolveDigitalEmployeeMemoryQuickView(view)}
        focusedMemoryId={focusMemory ?? null}
        memories={result.memories}
      />
    </div>
  );
}
