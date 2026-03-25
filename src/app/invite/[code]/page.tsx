"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { useInviteInfo, useJoinTeam } from "@/hooks/use-teams";

export default function InvitePage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { data, isLoading, error } = useInviteInfo(code);
  const joinMutation = useJoinTeam();

  const handleJoin = () => {
    joinMutation.mutate(code, {
      onSuccess: (result) => {
        toast.success("已成功加入团队");
        router.push(`/console/teams/${result.teamId}`);
      },
      onError: (err) => toast.error(err.message),
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-muted-foreground">加载中...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle>邀请链接无效</CardTitle>
            <CardDescription>
              该邀请链接无效或已过期，请联系团队管理员获取新的邀请链接
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  // Needs login
  if (data.needsLogin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle>加入团队</CardTitle>
            <CardDescription>
              {data.teamName
                ? `你被邀请加入「${data.teamName}」`
                : "你被邀请加入一个团队"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <p className="text-sm text-muted-foreground">请先登录后再加入团队</p>
            <Button asChild>
              <Link href={`/auth/login?redirect=/invite/${code}`}>
                前往登录
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Already a member
  if (data.alreadyMember) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle>{data.teamName}</CardTitle>
            <CardDescription>你已经是该团队的成员</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button asChild>
              <Link href={`/console/teams/${data.teamId}`}>查看团队</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Can join
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle>加入「{data.teamName}」</CardTitle>
          <CardDescription>
            {data.teamDescription || "你被邀请加入此团队"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          <p className="text-sm text-muted-foreground">
            当前 {data.memberCount} 位成员
          </p>
          <Button
            onClick={handleJoin}
            disabled={joinMutation.isPending}
            className="w-full"
          >
            {joinMutation.isPending ? "加入中..." : "加入团队"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
