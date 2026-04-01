"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import {
  parseSkillMd,
  serializeSkillMd,
} from "@/lib/skills/parser";
import { SKILL_CATEGORIES } from "@/lib/skills/categories";
import { useCreateSkill, useUpdateSkill } from "@/hooks/use-skills";
import { DEFAULT_MODEL, MODELS } from "@/lib/ai/models";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface SavedSkillData {
  name: string;
  description: string;
  systemPrompt: string;
  rawSkillMd: string;
  model: string;
}

interface SkillCreatorChatProps {
  orgId?: string;
  onSaved?: (data: SavedSkillData) => void;
  initialData?: {
    id: string;
    name: string;
    description: string | null;
    systemPrompt: string | null;
    model?: string | null;
  };
}

interface Question {
  id: string;
  type: "single" | "multi" | "text";
  label: string;
  options?: string[];
  placeholder?: string;
}

type Step = "input" | "questions" | "result";

/** Extract the ```questions JSON block from message content */
function extractQuestionsBlock(content: string): Question[] | null {
  const regex = /```questions\s*\n([\s\S]*?)```/g;
  let last: string | null = null;
  let match;
  while ((match = regex.exec(content)) !== null) {
    last = match[1].trim();
  }
  if (!last) return null;
  try {
    const parsed = JSON.parse(last);
    if (parsed.questions && Array.isArray(parsed.questions)) {
      return parsed.questions;
    }
    return null;
  } catch {
    return null;
  }
}

/** Extract the last ```skill ... ``` code block from message content */
function extractSkillBlock(content: string): string | null {
  const regex = /```skill\s*\n([\s\S]*?)```/g;
  let last: string | null = null;
  let match;
  while ((match = regex.exec(content)) !== null) {
    last = match[1].trim();
  }
  return last;
}

/** Get full text content from a message */
function getMessageText(
  msg: { parts?: Array<{ type: string; text?: string }> } | undefined
): string {
  if (!msg?.parts) return "";
  return msg.parts
    .filter(
      (p): p is { type: "text"; text: string } => p.type === "text"
    )
    .map((p) => p.text)
    .join("");
}

/** Spinner SVG component */
function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} fill="none" viewBox="0 0 24 24">
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

export function SkillCreatorChat({ orgId, onSaved, initialData }: SkillCreatorChatProps) {
  const router = useRouter();
  const createSkill = useCreateSkill();
  const updateSkill = useUpdateSkill();

  const isOptimizeMode = !!initialData;
  const [step, setStep] = useState<Step>(isOptimizeMode ? "input" : "input");
  const [skillName, setSkillName] = useState("");
  const [skillPurpose, setSkillPurpose] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  // Track custom input state per question (for single/multi with "自定义" option)
  const [customActive, setCustomActive] = useState<Record<string, boolean>>({});
  const [customText, setCustomText] = useState<Record<string, string>>({});
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editInstructions, setEditInstructions] = useState("");
  const [editModel, setEditModel] = useState(initialData?.model || DEFAULT_MODEL);
  const [saving, setSaving] = useState(false);

  // Single source of truth: what phase are we waiting for AI to complete?
  // null = idle, "questions" = waiting for questions, "skill" = waiting for skill
  const [pendingPhase, setPendingPhase] = useState<"questions" | "skill" | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [requestStartIndex, setRequestStartIndex] = useState(0);

  // Track already-processed assistant message ID to avoid reprocessing old messages
  const processedMsgIdRef = useRef<string | null>(null);
  const pendingPhaseRef = useRef<"questions" | "skill" | null>(null);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/skills/generate" }),
    []
  );

  const { messages, sendMessage, status, stop } = useChat({ transport });

  const isStreaming = status === "streaming" || status === "submitted";

  // Derived loading state — true when we're waiting for AI
  const loading = pendingPhase !== null;

  useEffect(() => {
    pendingPhaseRef.current = pendingPhase;
  }, [pendingPhase]);

  useEffect(() => {
    if (!isCancelling) return;
    if (status === "ready" || status === "error") {
      queueMicrotask(() => setIsCancelling(false));
    }
  }, [isCancelling, status]);

  // Count streaming characters from the latest unprocessed assistant message
  const streamingCharCount = useMemo(() => {
    if (!loading) return 0;
    const candidateMessages = messages.slice(requestStartIndex);
    const lastAssistant = [...candidateMessages]
      .reverse()
      .find((m) => m.role === "assistant");
    if (!lastAssistant) return 0;
    return getMessageText(lastAssistant).length;
  }, [messages, loading, requestStartIndex]);

  // Watch for AI response completion and parse results
  useEffect(() => {
    if (isStreaming || !pendingPhase) return;

    const candidateMessages = messages.slice(requestStartIndex);

    // Find the latest assistant message created after this request started
    const lastAssistant = [...candidateMessages]
      .reverse()
      .find((m) => m.role === "assistant");
    if (!lastAssistant) return;

    // Skip if this assistant message was already processed
    if (lastAssistant.id === processedMsgIdRef.current) return;

    const text = getMessageText(lastAssistant);
    if (!text) return;
    let handled = false;

    if (pendingPhase === "questions") {
      const parsed = extractQuestionsBlock(text);
      if (parsed && parsed.length > 0) {
        handled = true;
        processedMsgIdRef.current = lastAssistant.id;
        const initial: Record<string, string | string[]> = {};
        for (const q of parsed) {
          initial[q.id] = q.type === "multi" ? [] : "";
        }
        queueMicrotask(() => {
          setQuestions(parsed);
          setAnswers(initial);
          setCustomActive({});
          setCustomText({});
          setCurrentQuestion(0);
          setStep("questions");
          setPendingPhase(null);
        });
      }
    } else if (pendingPhase === "skill") {
      const block = extractSkillBlock(text);
      if (block) {
        handled = true;
        processedMsgIdRef.current = lastAssistant.id;
        const skill = parseSkillMd(block);
        queueMicrotask(() => {
          setEditName(skill.metadata.name);
          setEditCategory(skill.metadata.category || "");
          setEditDescription(skill.metadata.description || "");
          setEditInstructions(skill.instructions);
          setEditModel(initialData?.model || DEFAULT_MODEL);
          setStep("result");
          setPendingPhase(null);
        });
      }
    }

    // Stream finished but assistant output did not contain a valid block.
    if (!handled && pendingPhaseRef.current) {
      toast.error("AI 返回内容不完整，请重试");
      queueMicrotask(() => setPendingPhase(null));
    }
  }, [messages, isStreaming, pendingPhase, requestStartIndex]);

  // Safety net: if chat status goes to error while we're waiting, reset
  useEffect(() => {
    if (status === "error" && pendingPhase) {
      toast.error("AI 生成失败，请重试");
      queueMicrotask(() => setPendingPhase(null));
    }
  }, [status, pendingPhase]);

  // Optimize mode: auto-send existing skill content on mount
  const optimizeSentRef = useRef(false);
  useEffect(() => {
    if (!initialData || optimizeSentRef.current) return;
    optimizeSentRef.current = true;
    queueMicrotask(() => {
      setPendingPhase("questions");
      sendMessage({
        text: `我想优化一个已有的技能，请针对改进方向提出问题：\n\n名称：${initialData.name}\n\n描述：${initialData.description || "无"}\n\n当前系统提示词：\n${initialData.systemPrompt || "无"}`,
      });
    });
  }, [initialData, sendMessage]);

  // Step 1: Submit name + purpose to AI
  const handleSubmitInput = useCallback(() => {
    if (loading || isStreaming || isCancelling) return;
    if (!skillName.trim() || !skillPurpose.trim()) return;
    setRequestStartIndex(messages.length);
    setPendingPhase("questions");
    sendMessage({
      text: `我想创建一个技能：\n\n名称：${skillName.trim()}\n\n作用描述：${skillPurpose.trim()}`,
    });
  }, [loading, isStreaming, isCancelling, skillName, skillPurpose, messages.length, sendMessage]);

  // Step 2: Submit answers to AI
  const handleSubmitAnswers = useCallback(() => {
    if (loading || isStreaming || isCancelling) return;
    setRequestStartIndex(messages.length);
    setPendingPhase("skill");

    const lines: string[] = ["以下是我的回答：\n"];
    for (const q of questions) {
      const isCustom = customActive[q.id];
      const custom = customText[q.id]?.trim();

      if (q.type === "single") {
        const val = isCustom ? (custom || "未填写") : ((answers[q.id] as string) || "未填写");
        lines.push(`${q.label}\n回答：${val}`);
      } else if (q.type === "multi") {
        const selected = (answers[q.id] as string[]) || [];
        const all = isCustom && custom ? [...selected, custom] : selected;
        lines.push(`${q.label}\n回答：${all.length > 0 ? all.join("、") : "未选择"}`);
      } else {
        lines.push(`${q.label}\n回答：${(answers[q.id] as string) || "未填写"}`);
      }
      lines.push("");
    }

    sendMessage({ text: lines.join("\n") });
  }, [loading, isStreaming, isCancelling, questions, answers, customActive, customText, messages.length, sendMessage]);

  const handleCancelGeneration = useCallback(() => {
    if (isCancelling) return;
    setIsCancelling(true);
    stop();
    setPendingPhase(null);
    setRequestStartIndex(messages.length);
    toast("已取消本次生成");
  }, [isCancelling, messages.length, stop]);

  // Save skill
  const handleSave = useCallback(() => {
    if (!editName.trim()) {
      toast.error("请填写 Agent 名称");
      return;
    }
    setSaving(true);

    const rawSkillMd = serializeSkillMd(
      { name: editName.trim(), description: editDescription.trim() || undefined, category: editCategory || undefined },
      editInstructions.trim()
    );

    const body = { rawSkillMd, model: editModel, orgId };

    const onDone = () => {
      toast.success(isOptimizeMode ? "Agent 已更新" : "Agent 已创建");
      if (onSaved) {
          onSaved({
            name: editName.trim(),
            description: editDescription.trim(),
            systemPrompt: editInstructions.trim(),
            rawSkillMd,
            model: editModel,
          });
      } else if (initialData) {
        // Optimize mode: navigate to edit page to reload with fresh data
        const editUrl = orgId
          ? `/orgs/${orgId}/agents/${initialData.id}`
          : `/console/skills/${initialData.id}`;
        router.push(editUrl);
        router.refresh();
      } else {
        // Create mode: redirect to list page
        router.push(orgId ? `/orgs/${orgId}/agents` : "/console");
      }
    };
    const onFail = () => {
      toast.error("保存失败");
      setSaving(false);
    };

    if (initialData) {
      // Update existing skill
      updateSkill.mutate(
        { id: initialData.id, body },
        { onSuccess: onDone, onError: onFail }
      );
    } else {
      // Create new skill
      createSkill.mutate(body, { onSuccess: onDone, onError: onFail });
    }
  }, [
    editName,
    editCategory,
    editDescription,
    editInstructions,
    editModel,
    orgId,
    createSkill,
    updateSkill,
    isOptimizeMode,
    initialData,
    router,
    onSaved,
  ]);

  // Regenerate: go back to step 2
  const handleRegenerate = useCallback(() => {
    setPendingPhase(null); // ensure clean state
    setCurrentQuestion(0);
    setStep("questions");
  }, []);

  // Update answer for a question
  const updateAnswer = useCallback(
    (questionId: string, value: string | string[]) => {
      setAnswers((prev) => ({ ...prev, [questionId]: value }));
    },
    []
  );

  // Toggle a multi-select option
  const toggleMultiOption = useCallback(
    (questionId: string, option: string) => {
      setAnswers((prev) => {
        const current = (prev[questionId] as string[]) || [];
        const next = current.includes(option)
          ? current.filter((o) => o !== option)
          : [...current, option];
        return { ...prev, [questionId]: next };
      });
    },
    []
  );


  return (
    <div className="space-y-4">
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">
          {step === "input" && (isOptimizeMode ? "AI 正在分析 Agent..." : "创建 Agent")}
          {step === "questions" && "补充信息"}
          {step === "result" && "Agent 预览"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Step 1: Input name and purpose (or loading state in optimize mode) */}
        {step === "input" && (
          <>
            {isOptimizeMode ? (
              <div className="flex flex-col items-center justify-center py-8 gap-3 text-muted-foreground">
                <Spinner className="h-6 w-6" />
                <p>AI 正在分析当前 Agent（{streamingCharCount} 字）...</p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="skill-name">Agent 名称</Label>
                  <Input
                    id="skill-name"
                    value={skillName}
                    onChange={(e) => setSkillName(e.target.value)}
                    placeholder="例如：Python 辅导老师"
                    disabled={loading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="skill-purpose">Agent 作用 / 描述</Label>
                  <Textarea
                    id="skill-purpose"
                    value={skillPurpose}
                    onChange={(e) => setSkillPurpose(e.target.value)}
                    placeholder="描述这个 Agent 应该做什么、适用什么场景..."
                    rows={4}
                    disabled={loading}
                  />
                </div>
                <div className="flex justify-end">
                  <div className="flex gap-2">
                    {loading && (
                      <Button variant="outline" onClick={handleCancelGeneration}>
                        取消生成
                      </Button>
                    )}
                    <Button
                      onClick={handleSubmitInput}
                      disabled={!skillName.trim() || !skillPurpose.trim() || loading}
                    >
                      {loading ? (
                        <>
                          <Spinner className="h-4 w-4 mr-2" />
                          AI 正在分析（{streamingCharCount} 字）...
                        </>
                      ) : (
                        "下一步 →"
                      )}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* Step 2: Answer AI questions (one at a time) */}
        {step === "questions" && questions.length > 0 && (() => {
          const q = questions[currentQuestion];
          const isFirst = currentQuestion === 0;
          const isLast = currentQuestion === questions.length - 1;
          return (
            <>
              {/* Progress indicator */}
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>问题 {currentQuestion + 1} / {questions.length}</span>
                <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${((currentQuestion + 1) / questions.length) * 100}%` }}
                  />
                </div>
              </div>

              <div key={q.id} className="space-y-3">
                <Label className="text-sm font-medium">
                  {q.label}
                  {q.type === "multi" && (
                    <span className="text-muted-foreground font-normal ml-1">
                      （多选）
                    </span>
                  )}
                </Label>

                {q.type === "single" && q.options && (
                  <div className="space-y-2">
                    <div className="flex flex-col gap-2">
                      {q.options.map((option) => (
                        <label
                          key={option}
                          className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer transition-colors ${
                            !customActive[q.id] && answers[q.id] === option
                              ? "border-primary bg-primary/5 text-primary"
                              : "border-border hover:border-primary/50"
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            value={option}
                            checked={!customActive[q.id] && answers[q.id] === option}
                            onChange={() => {
                              setCustomActive((p) => ({ ...p, [q.id]: false }));
                              updateAnswer(q.id, option);
                            }}
                            className="sr-only"
                          />
                          {option}
                        </label>
                      ))}
                      <label
                        className={`inline-flex items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm cursor-pointer transition-colors ${
                          customActive[q.id]
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={!!customActive[q.id]}
                          onChange={() => {
                            setCustomActive((p) => ({ ...p, [q.id]: true }));
                            updateAnswer(q.id, customText[q.id] || "");
                          }}
                          className="sr-only"
                        />
                        自定义
                      </label>
                    </div>
                    {customActive[q.id] && (
                      <Input
                        value={customText[q.id] || ""}
                        onChange={(e) => {
                          setCustomText((p) => ({ ...p, [q.id]: e.target.value }));
                          updateAnswer(q.id, e.target.value);
                        }}
                        placeholder="输入自定义回答..."
                        autoFocus
                      />
                    )}
                  </div>
                )}

                {q.type === "multi" && q.options && (
                  <div className="space-y-2">
                    <div className="flex flex-col gap-2">
                      {q.options.map((option) => {
                        const selected = (
                          (answers[q.id] as string[]) || []
                        ).includes(option);
                        return (
                          <label
                            key={option}
                            className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer transition-colors ${
                              selected
                                ? "border-primary bg-primary/5 text-primary"
                                : "border-border hover:border-primary/50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => toggleMultiOption(q.id, option)}
                              className="sr-only"
                            />
                            {selected ? "✓ " : ""}
                            {option}
                          </label>
                        );
                      })}
                      <label
                        className={`inline-flex items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm cursor-pointer transition-colors ${
                          customActive[q.id]
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={!!customActive[q.id]}
                          onChange={() => setCustomActive((p) => ({ ...p, [q.id]: !p[q.id] }))}
                          className="sr-only"
                        />
                        {customActive[q.id] ? "✓ " : ""}自定义
                      </label>
                    </div>
                    {customActive[q.id] && (
                      <Input
                        value={customText[q.id] || ""}
                        onChange={(e) => setCustomText((p) => ({ ...p, [q.id]: e.target.value }))}
                        placeholder="输入自定义回答..."
                        autoFocus
                      />
                    )}
                  </div>
                )}

                {q.type === "text" && (
                  <Textarea
                    value={(answers[q.id] as string) || ""}
                    onChange={(e) => updateAnswer(q.id, e.target.value)}
                    placeholder={q.placeholder || "请输入..."}
                    rows={3}
                  />
                )}
              </div>

              <div className="flex justify-between pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    if (isFirst) {
                      if (!isOptimizeMode) {
                        setPendingPhase(null);
                        setStep("input");
                      }
                    } else {
                      setCurrentQuestion((i) => i - 1);
                    }
                  }}
                  disabled={loading || (isFirst && isOptimizeMode)}
                >
                  ← 上一步
                </Button>
                {isLast ? (
                  <div className="flex gap-2">
                    {loading && (
                      <Button variant="outline" onClick={handleCancelGeneration}>
                        取消生成
                      </Button>
                    )}
                    <Button onClick={handleSubmitAnswers} disabled={loading}>
                      {loading ? (
                        <>
                          <Spinner className="h-4 w-4 mr-2" />
                          AI 正在生成（{streamingCharCount} 字）...
                        </>
                      ) : (
                        "生成 Agent →"
                      )}
                    </Button>
                  </div>
                ) : (
                  <Button onClick={() => setCurrentQuestion((i) => i + 1)}>
                    下一题 →
                  </Button>
                )}
              </div>
            </>
          );
        })()}

        {/* Step 3: Preview and save */}
        {step === "result" && (
          <>
            <div className="space-y-2">
              <Label htmlFor="edit-model">模型</Label>
              <Select value={editModel} onValueChange={setEditModel}>
                <SelectTrigger id="edit-model">
                  <SelectValue placeholder="请选择模型" />
                </SelectTrigger>
                <SelectContent>
                  {MODELS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-name">名称</Label>
              <Input
                id="edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-category">分类</Label>
              <Input
                id="edit-category"
                list="edit-category-suggestions"
                placeholder="选择或输入自定义分类"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
              />
              <datalist id="edit-category-suggestions">
                {SKILL_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-desc">描述</Label>
              <Input
                id="edit-desc"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-instructions">系统提示词</Label>
              <Textarea
                id="edit-instructions"
                value={editInstructions}
                onChange={(e) => setEditInstructions(e.target.value)}
                rows={12}
                className="font-mono text-sm"
              />
            </div>
            <div className="flex justify-between pt-2">
              <Button
                variant="outline"
                onClick={handleRegenerate}
                disabled={saving}
              >
                ← 重新生成
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "保存中..." : isOptimizeMode ? "保存更新" : "保存"}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>

    </div>
  );
}
