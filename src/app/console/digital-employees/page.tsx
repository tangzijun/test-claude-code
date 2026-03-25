export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { DigitalEmployeeList } from "@/components/digital-employees/digital-employee-list";
import {
  canCreateDigitalEmployee,
  listVisibleDigitalEmployees,
} from "@/lib/digital-employees/service";

export default async function DigitalEmployeesPage({
  searchParams,
}: {
  searchParams?: Promise<{
    integrationKey?: string;
    toolKey?: string;
  }>;
}) {
  const user = await getUser();
  if (!user) redirect("/auth/login");

  const resolvedSearchParams = searchParams ? await searchParams : {};

  const [items, createAbility] = await Promise.all([
    listVisibleDigitalEmployees(user.id),
    canCreateDigitalEmployee(user.id),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">数字员工</h1>
          <p className="text-muted-foreground">
            企业内可被管理员塑造、被成员使用的组织级数字员工。
          </p>
        </div>
        {createAbility.allowed ? (
          <Link
            href="/console/digital-employees/new"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white"
          >
            创建数字员工
          </Link>
        ) : (
          <div className="text-right">
            <div className="rounded-lg border border-dashed px-4 py-2 text-sm text-muted-foreground">
              仅组织 Owner 可创建数字员工
            </div>
          </div>
        )}
      </div>

      <DigitalEmployeeList
        items={items}
        selectionHint={{
          integrationKey: resolvedSearchParams.integrationKey,
          toolKey: resolvedSearchParams.toolKey,
        }}
      />
    </div>
  );
}
