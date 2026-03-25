"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format } from "date-fns";

type TeamItem = {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string;
  createdAt: string;
  memberCount: number;
  skillCount: number;
  mcpCount: number;
};

type MemberItem = {
  userId: string;
  userName: string | null;
  phoneNumber: string | null;
  role: string;
  joinedAt: string;
};

export function TeamManager() {
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [membersTeam, setMembersTeam] = useState<TeamItem | null>(null);
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);

  const fetchTeams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/teams");
      const data = await res.json();
      setTeams(data.list ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  const openMembers = async (team: TeamItem) => {
    setMembersTeam(team);
    setMembersLoading(true);
    try {
      const res = await fetch(`/api/admin/teams/${team.id}/members`);
      const data = await res.json();
      setMembers(data.list ?? []);
    } finally {
      setMembersLoading(false);
    }
  };

  const roleLabel = (role: string) => {
    switch (role) {
      case "owner":
        return "拥有者";
      case "admin":
        return "管理员";
      case "member":
        return "成员";
      default:
        return role;
    }
  };

  return (
    <div className="space-y-4">
      {loading ? (
        <p className="text-muted-foreground text-sm">加载中...</p>
      ) : teams.length === 0 ? (
        <p className="text-muted-foreground text-sm">暂无团队</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 text-left font-medium">团队名称</th>
                <th className="px-4 py-3 text-left font-medium">描述</th>
                <th className="px-4 py-3 text-left font-medium">邀请码</th>
                <th className="px-4 py-3 text-left font-medium">成员数</th>
                <th className="px-4 py-3 text-left font-medium">技能数</th>
                <th className="px-4 py-3 text-left font-medium">MCP数</th>
                <th className="px-4 py-3 text-left font-medium">创建时间</th>
                <th className="px-4 py-3 text-left font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((team) => (
                <tr key={team.id} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium">{team.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {team.description || "-"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {team.inviteCode}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary">{team.memberCount}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary">{team.skillCount}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary">{team.mcpCount}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {format(new Date(team.createdAt), "yyyy-MM-dd HH:mm")}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openMembers(team)}
                    >
                      查看成员
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Members Dialog */}
      <Dialog
        open={!!membersTeam}
        onOpenChange={() => setMembersTeam(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {membersTeam?.name} - 成员列表
            </DialogTitle>
          </DialogHeader>
          {membersLoading ? (
            <p className="text-muted-foreground text-sm py-4">加载中...</p>
          ) : members.length === 0 ? (
            <p className="text-muted-foreground text-sm py-4">暂无成员</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-3 py-2 text-left font-medium">姓名</th>
                    <th className="px-3 py-2 text-left font-medium">手机号</th>
                    <th className="px-3 py-2 text-left font-medium">角色</th>
                    <th className="px-3 py-2 text-left font-medium">加入时间</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.userId} className="border-b last:border-0">
                      <td className="px-3 py-2">{m.userName || "-"}</td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {m.phoneNumber || "-"}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="secondary" className="text-xs">
                          {roleLabel(m.role)}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {format(new Date(m.joinedAt), "yyyy-MM-dd HH:mm")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
