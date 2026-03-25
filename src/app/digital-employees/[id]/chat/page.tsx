export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth-server";
import { DigitalEmployeeChat } from "@/components/digital-employees/digital-employee-chat";
import {
  getDigitalEmployeeDetail,
  listDigitalEmployeeChatMessages,
} from "@/lib/digital-employees/service";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function DigitalEmployeeChatPage({ params }: PageProps) {
  const user = await getUser();
  if (!user) redirect("/auth/login");

  const { id } = await params;
  const detail = await getDigitalEmployeeDetail(user.id, id);
  if (!detail) redirect("/console/digital-employees");
  const initialMessages = await listDigitalEmployeeChatMessages(detail.employee.id);

  return (
    <div className="h-screen overflow-y-auto">
      <div className="mx-auto max-w-4xl px-4 py-6">
        <DigitalEmployeeChat
          employeeId={detail.employee.id}
          employeeName={detail.employee.name}
          employeeStatus={detail.employee.status}
          identity={detail.persona.identity}
          responsibilities={detail.persona.responsibilities}
          initialMessages={initialMessages}
        />
      </div>
    </div>
  );
}
