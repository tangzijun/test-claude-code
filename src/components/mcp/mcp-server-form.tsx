"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import {
  useCreateMcpServer,
  useUpdateMcpServer,
} from "@/hooks/use-mcp-servers";
import {
  useCreateTeamMcpServer,
  useUpdateTeamMcpServer,
} from "@/hooks/use-team-mcp-servers";

const CONFIG_PLACEHOLDER = JSON.stringify(
  {
    type: "sse",
    url: "https://my-mcp-server.com/sse",
    headers: { Authorization: "Bearer token" },
  },
  null,
  2
);

interface McpServerFormProps {
  initialData?: {
    id: string;
    name: string;
    config: unknown;
    enabled: boolean;
  };
  teamId?: string;
}

export function McpServerForm({ initialData, teamId }: McpServerFormProps) {
  const router = useRouter();
  const isEditing = !!initialData;
  const isTeamMode = !!teamId;
  const createServer = useCreateMcpServer();
  const updateServer = useUpdateMcpServer();
  const createTeamServer = useCreateTeamMcpServer();
  const updateTeamServer = useUpdateTeamMcpServer();
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState(initialData?.name || "");
  const [config, setConfig] = useState(
    initialData ? JSON.stringify(initialData.config, null, 2) : ""
  );
  const [configError, setConfigError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("名称为必填项");
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(config);
    } catch {
      setConfigError("无效的 JSON 格式");
      return;
    }

    if (!parsed.type || !parsed.url) {
      setConfigError("config 必须包含 type 和 url 字段");
      return;
    }

    setConfigError("");
    setLoading(true);

    const body = { name: name.trim(), config: parsed };
    const successRedirect = isTeamMode
      ? `/console/teams/${teamId}/mcp`
      : "/console/mcp";
    const onDone = () => {
      toast.success(isEditing ? "MCP 服务器已更新" : "MCP 服务器已创建");
      router.push(successRedirect);
    };
    const onFail = () => {
      toast.error("保存 MCP 服务器失败");
      setLoading(false);
    };

    if (isEditing) {
      if (isTeamMode) {
        updateTeamServer.mutate(
          { teamId, serverId: initialData.id, body },
          { onSuccess: onDone, onError: onFail }
        );
      } else {
        updateServer.mutate(
          { id: initialData.id, body },
          { onSuccess: onDone, onError: onFail }
        );
      }
    } else {
      if (isTeamMode) {
        createTeamServer.mutate(
          { teamId, body },
          { onSuccess: onDone, onError: onFail }
        );
      } else {
        createServer.mutate(body, { onSuccess: onDone, onError: onFail });
      }
    }
  };

  const title = isTeamMode
    ? isEditing ? "编辑团队 MCP 服务器" : "添加团队 MCP 服务器"
    : isEditing ? "编辑 MCP 服务器" : "添加新 MCP 服务器";

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{title}</CardTitle>
          <Button type="submit" size="sm" disabled={loading}>
            {loading
              ? "保存中..."
              : isEditing
                ? "更新服务器"
                : "创建服务器"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">名称</Label>
            <Input
              id="name"
              placeholder="我的 MCP 服务器"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="config">配置 (JSON)</Label>
            <Textarea
              id="config"
              className="font-mono text-sm"
              rows={8}
              placeholder={CONFIG_PLACEHOLDER}
              value={config}
              onChange={(e) => {
                setConfig(e.target.value);
                setConfigError("");
              }}
              required
            />
            {configError && (
              <p className="text-sm text-destructive">{configError}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
