import Link from "next/link";
import type { AgentSummaryCardReadModel } from "@/lib/agent-os-management-application";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatAgentOsDateTime } from "./formatters";

export function AgentSummaryCardGrid({
  items,
}: {
  items: AgentSummaryCardReadModel[];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <Card key={item.id}>
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <CardTitle>{item.name}</CardTitle>
                <CardDescription>{item.summary ?? "暂无身份简介"}</CardDescription>
              </div>
              <Badge variant="secondary">{item.status}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="space-y-1">
                <dt className="text-muted-foreground">Contacts</dt>
                <dd className="font-medium">{item.contactCount}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-muted-foreground">Tasks</dt>
                <dd className="font-medium">{item.taskCount}</dd>
              </div>
              <div className="col-span-2 space-y-1">
                <dt className="text-muted-foreground">Last active</dt>
                <dd className="font-medium">
                  {formatAgentOsDateTime(item.lastActivityAt)}
                </dd>
              </div>
            </dl>
          </CardContent>
          <CardFooter>
            <Button asChild className="w-full">
              <Link href={`/console/agent-os/${item.id}/contacts`}>进入管理</Link>
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
