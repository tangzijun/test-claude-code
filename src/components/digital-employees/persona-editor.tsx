"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

type PersonaEditorProps = {
  employeeId: string;
  initialIdentity: string;
  initialResponsibilities: string[];
  initialFocusAreas: string[];
};

type PersonaEditorFailureState = {
  message: string;
  failureRunHref: string | null;
};

export function parseLineListInput(value: string) {
  const lines = value
    .split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);

  return Array.from(new Set(lines));
}

export function buildPersonaEditorFailureState(input: {
  employeeId: string;
  payload: { error?: string; runId?: string } | null;
}): PersonaEditorFailureState {
  return {
    message: input.payload?.error || "更新 Persona 失败",
    failureRunHref:
      typeof input.payload?.runId === "string"
        ? `/console/digital-employees/${input.employeeId}/runs?view=attention&attentionKind=failed&focusRun=${input.payload.runId}`
        : null,
  };
}

export function DigitalEmployeePersonaEditor({
  employeeId,
  initialIdentity,
  initialResponsibilities,
  initialFocusAreas,
}: PersonaEditorProps) {
  const router = useRouter();
  const [identity, setIdentity] = useState(initialIdentity);
  const [responsibilities, setResponsibilities] = useState(
    initialResponsibilities.join("\n")
  );
  const [focusAreas, setFocusAreas] = useState(initialFocusAreas.join("\n"));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<PersonaEditorFailureState | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/digital-employees/${employeeId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personaPatch: {
            identity: identity.trim(),
            responsibilities: parseLineListInput(responsibilities),
            focusAreas: parseLineListInput(focusAreas),
          },
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw buildPersonaEditorFailureState({
          employeeId,
          payload: data,
        });
      }

      toast.success("Persona 已更新");
      router.refresh();
    } catch (submitError) {
      const failureState =
        typeof submitError === "object" &&
        submitError !== null &&
        "message" in submitError
          ? (submitError as PersonaEditorFailureState)
          : {
              message: "更新失败，请稍后重试",
              failureRunHref: null,
            };
      setError(failureState);
      toast.error(failureState.message);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border bg-white p-6">
      <div>
        <h2 className="text-lg font-semibold">Persona 管理</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          管理员可以在这里直接调整数字员工的身份、职责和关注重点。
        </p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">身份</label>
        <input
          value={identity}
          onChange={(event) => setIdentity(event.target.value)}
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">职责</label>
        <textarea
          value={responsibilities}
          onChange={(event) => setResponsibilities(event.target.value)}
          rows={4}
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
        <p className="text-xs text-muted-foreground">每行一条，也支持用逗号分隔。</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">关注重点</label>
        <textarea
          value={focusAreas}
          onChange={(event) => setFocusAreas(event.target.value)}
          rows={3}
          className="w-full rounded-lg border px-3 py-2 text-sm"
        />
        <p className="text-xs text-muted-foreground">每行一条，也支持用逗号分隔。</p>
      </div>

      {error ? (
        <div className="space-y-1 text-sm text-red-600">
          <p>{error.message}</p>
          {error.failureRunHref ? (
            <a href={error.failureRunHref} className="underline underline-offset-2">
              查看失败运行
            </a>
          ) : null}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting || !identity.trim()}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "保存中..." : "保存 Persona"}
      </button>
    </form>
  );
}
