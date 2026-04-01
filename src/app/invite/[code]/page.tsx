"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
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

interface InviteInfo {
  orgId: string;
  orgName: string;
  orgDescription: string | null;
  memberCount: number;
  alreadyMember?: boolean;
  needsLogin?: boolean;
}

export default function InvitePage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { data, isLoading, error } = useQuery({
    queryKey: ["invites", "info", code],
    queryFn: async () => {
      const res = await fetch(`/api/invite/${code}`);
      if (!res.ok) throw new Error("Invalid invite");
      return res.json() as Promise<InviteInfo>;
    },
    enabled: !!code,
    retry: false,
  });
  const joinMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/invite/${code}/join`, {
        method: "POST",
      });
      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        throw new Error(result.error || "Failed to join org");
      }
      return res.json() as Promise<{ orgId: string; alreadyMember?: boolean }>;
    },
  });

  const handleJoin = () => {
    joinMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success("已成功加入企业");
        router.push("/");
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
              该邀请链接无效或已过期，请联系企业管理员获取新的邀请链接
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
              {data.orgName
                ? `你被邀请加入「${data.orgName}」`
                : "你被邀请加入一个企业"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <p className="text-sm text-muted-foreground">请先登录后再加入企业</p>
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
            <CardTitle>{data.orgName}</CardTitle>
            <CardDescription>你已经是该企业的成员</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button asChild>
              <Link href="/">进入首页</Link>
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
          <CardTitle>加入「{data.orgName}」</CardTitle>
          <CardDescription>
            {data.orgDescription || "你被邀请加入此企业"}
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
            {joinMutation.isPending ? "加入中..." : "加入企业"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
