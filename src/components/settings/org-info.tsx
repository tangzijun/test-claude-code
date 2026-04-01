import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";

interface OrgInfoProps {
  binding: {
    codeName: string;
    code: string;
    boundAt: string;
  } | null;
}

export function OrgInfo({ binding }: OrgInfoProps) {
  if (!binding) {
    return (
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>企业邀请码信息</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">暂未绑定企业邀请码</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>企业邀请码信息</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>企业邀请码名称</Label>
          <Input value={binding.codeName} disabled />
        </div>
        <div className="space-y-2">
          <Label>企业邀请码</Label>
          <Input value={binding.code} disabled />
        </div>
        <div className="space-y-2">
          <Label>绑定时间</Label>
          <Input
            value={format(new Date(binding.boundAt), "yyyy-MM-dd HH:mm")}
            disabled
          />
        </div>
      </CardContent>
    </Card>
  );
}
