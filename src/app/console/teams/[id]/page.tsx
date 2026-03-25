"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  useTeam,
  useUpdateTeam,
  useDeleteTeam,
  useRegenerateInvite,
  useRemoveMember,
  useUpdateMemberRole,
} from "@/hooks/use-teams";
import { useTeamSkills } from "@/hooks/use-team-skills";
import { useTeamMcpServers } from "@/hooks/use-team-mcp-servers";

export default function OrgDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: org, isLoading } = useTeam(id);
  const { data: teamSkills = [] } = useTeamSkills(id);
  const { data: teamMcpServers = [] } = useTeamMcpServers(id);
  const updateMutation = useUpdateTeam();
  const deleteMutation = useDeleteTeam();
  const regenerateMutation = useRegenerateInvite();
  const removeMemberMutation = useRemoveMember();
  const updateRoleMutation = useUpdateMemberRole();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [regenerateOpen, setRegenerateOpen] = useState(false);

  const isOwner = org?.currentUserRole === "owner";

  // Initialize form when data loads
  if (org && !editing && name === "" && description === "") {
    setName(org.name);
    setDescription(org.description || "");
  }

  const handleStartEdit = () => {
    if (!org) return;
    setName(org.name);
    setDescription(org.description || "");
    setEditing(true);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    updateMutation.mutate(
      { id, body: { name: name.trim(), description: description.trim() || undefined } },
      {
        onSuccess: () => {
          toast.success("团队信息已更新");
          setEditing(false);
        },
        onError: () => toast.error("更新失败"),
      }
    );
  };

  const handleDelete = () => {
    deleteMutation.mutate(id, {
      onSuccess: () => {
        toast.success("团队已删除");
        router.push("/console/teams");
      },
      onError: () => toast.error("删除失败"),
    });
  };

  const handleRegenerate = () => {
    regenerateMutation.mutate(id, {
      onSuccess: () => {
        toast.success("邀请链接已重新生成");
        setRegenerateOpen(false);
      },
      onError: () => toast.error("重新生成失败"),
    });
  };

  const handleRemoveMember = (userId: string, userName: string | null) => {
    removeMemberMutation.mutate(
      { teamId: id, userId },
      {
        onSuccess: () => {
          toast.success(`已移除 ${userName || "成员"}`);
        },
        onError: (err) => toast.error(err.message),
      }
    );
  };

  const handleToggleAdmin = (userId: string, currentRole: string) => {
    const newRole = currentRole === "admin" ? "member" : "admin";
    updateRoleMutation.mutate(
      { teamId: id, userId, role: newRole as "admin" | "member" },
      {
        onSuccess: () => {
          toast.success(newRole === "admin" ? "已设为管理员" : "已取消管理员");
        },
        onError: (err) => toast.error(err.message),
      }
    );
  };

  const handleLeave = (userId: string) => {
    removeMemberMutation.mutate(
      { teamId: id, userId },
      {
        onSuccess: () => {
          toast.success("已退出团队");
          router.push("/console/teams");
        },
        onError: (err) => toast.error(err.message),
      }
    );
  };

  const inviteUrl = org
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/invite/${org.inviteCode}`
    : "";

  const copyInviteLink = () => {
    const currentUser = org?.members.find((m) => m.userId === org.currentUserId);
    const userName = currentUser?.userName || "某人";
    const text = `【企聊聊-AI提效平台】${userName}邀请你加入团队【${org?.name}】${inviteUrl}`;
    navigator.clipboard.writeText(text);
    toast.success("邀请链接已复制");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        加载中...
      </div>
    );
  }

  if (!org) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        团队不存在
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      {/* Resource overview */}
      <div className="grid grid-cols-1 gap-4">
        <Link
          href={`/console/teams/${id}/skills`}
          className="rounded-lg border p-4 hover:bg-accent transition-colors"
        >
          <div className="text-2xl font-bold">{teamSkills.length}</div>
          <div className="text-sm text-muted-foreground">团队技能</div>
        </Link>
      </div>

      {/* Edit form (owner only) */}
      {isOwner && (
        <section className="space-y-4 rounded-lg border p-4">
          <h2 className="text-lg font-semibold">团队信息</h2>
          {editing ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">名称</Label>
                <Input
                  id="edit-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-desc">描述</Label>
                <Textarea
                  id="edit-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setEditing(false)}
                >
                  取消
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={updateMutation.isPending || !name.trim()}
                >
                  {updateMutation.isPending ? "保存中..." : "保存"}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" onClick={handleStartEdit}>
              编辑信息
            </Button>
          )}
        </section>
      )}

      {/* Invite link (owner only) */}
      {isOwner && (
        <section className="space-y-4 rounded-lg border p-4">
          <h2 className="text-lg font-semibold">邀请链接</h2>
          <p className="text-sm text-muted-foreground">
            分享此链接邀请他人加入团队
          </p>
          <div className="flex gap-2">
            <Input value={inviteUrl} readOnly className="font-mono text-sm" />
            <Button variant="outline" onClick={copyInviteLink} className="shrink-0">
              复制
            </Button>
          </div>
          <Dialog open={regenerateOpen} onOpenChange={setRegenerateOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                重新生成邀请链接
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>重新生成邀请链接</DialogTitle>
                <DialogDescription>
                  旧的邀请链接将立即失效，确定要重新生成吗？
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setRegenerateOpen(false)}>
                  取消
                </Button>
                <Button
                  onClick={handleRegenerate}
                  disabled={regenerateMutation.isPending}
                >
                  {regenerateMutation.isPending ? "生成中..." : "确认"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </section>
      )}

      {/* Members */}
      <section className="space-y-4 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">
          成员列表 ({org.members.length})
        </h2>
        <div className="flex flex-col gap-2">
          {org.members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between rounded-lg border p-3"
            >
              <div className="flex items-center gap-2">
                <span className="font-medium">
                  {member.userName || "未设置昵称"}
                </span>
                <Badge
                  variant={member.role === "owner" ? "default" : member.role === "admin" ? "outline" : "secondary"}
                  className="text-xs"
                >
                  {member.role === "owner" ? "拥有者" : member.role === "admin" ? "管理员" : "成员"}
                </Badge>
              </div>
              <div className="flex items-center gap-1">
                {/* Owner can toggle admin role for non-owners */}
                {isOwner && member.role !== "owner" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleToggleAdmin(member.userId, member.role)}
                    disabled={updateRoleMutation.isPending}
                  >
                    {member.role === "admin" ? "取消管理员" : "设为管理员"}
                  </Button>
                )}
                {/* Owner can remove non-owners */}
                {isOwner && member.role !== "owner" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() =>
                      handleRemoveMember(member.userId, member.userName)
                    }
                    disabled={removeMemberMutation.isPending}
                  >
                    移除
                  </Button>
                )}
                {/* Non-owner sees leave button on their own row */}
                {!isOwner && member.userId === org.currentUserId && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => handleLeave(member.userId)}
                    disabled={removeMemberMutation.isPending}
                  >
                    退出团队
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Non-owner: leave button */}
      {!isOwner && (
        <section className="rounded-lg border border-destructive/50 p-4">
          <h2 className="text-lg font-semibold text-destructive">退出团队</h2>
          <p className="text-sm text-muted-foreground mt-1">
            退出后将无法访问团队资源，需要重新通过邀请链接加入
          </p>
          <Button
            variant="destructive"
            className="mt-4"
            onClick={() => handleLeave(org.currentUserId)}
          >
            退出团队
          </Button>
        </section>
      )}

      {/* Danger zone (owner only) */}
      {isOwner && (
        <section className="rounded-lg border border-destructive/50 p-4">
          <h2 className="text-lg font-semibold text-destructive">危险操作</h2>
          <p className="text-sm text-muted-foreground mt-1">
            删除团队后，所有成员将被移除，该操作不可撤销
          </p>
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger asChild>
              <Button variant="destructive" className="mt-4">
                删除团队
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>删除团队</DialogTitle>
                <DialogDescription>
                  确定要删除「{org.name}
                  」吗？所有成员将被移除，该操作不可撤销。
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDeleteOpen(false)}
                >
                  取消
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                >
                  {deleteMutation.isPending ? "删除中..." : "确认删除"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </section>
      )}
    </div>
  );
}
