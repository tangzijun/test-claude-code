interface BuildInputSnapshotParams {
  systemPrompt?: string;
  model: string | null;
  modelMessages: unknown;
}

interface InputSnapshotRecord {
  systemPrompt: string;
  model: string | null;
  inputMessages: unknown;
}

export function buildInputSnapshot({
  systemPrompt,
  model,
  modelMessages,
}: BuildInputSnapshotParams): InputSnapshotRecord {
  return {
    systemPrompt: systemPrompt ?? "",
    model,
    inputMessages: JSON.parse(JSON.stringify(modelMessages)) as unknown,
  };
}
