export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { canCreateDigitalEmployee } from "@/lib/digital-employees/service";
import { DigitalEmployeeForm } from "@/components/digital-employees/digital-employee-form";

export default async function NewDigitalEmployeePage() {
  const user = await getUser();
  if (!user) redirect("/auth/login");

  const ability = await canCreateDigitalEmployee(user.id);
  if (!ability.allowed) {
    redirect("/console/digital-employees");
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">创建数字员工</h1>
        <p className="text-muted-foreground">
          Foundation 阶段先创建最小 Digital Employee，本体、默认 Persona 和管理员映射会同时建立。
        </p>
      </div>

      <DigitalEmployeeForm mode="create" />
    </div>
  );
}
