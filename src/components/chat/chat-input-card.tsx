"use client";

import { useRef, useEffect, useState, forwardRef, useImperativeHandle, useCallback } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilePreviewStrip, type AttachedFile } from "./file-preview-strip";
import { toast } from "sonner";
import { formatAudioDuration, getPreferredRecordingMimeType } from "@/lib/chat/voice-utils";

interface Skill {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
}

import { MODELS } from "@/lib/ai/models";

interface ChatInputCardProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  isLoading?: boolean;
  onStop?: () => void;
  skills?: Skill[];
  selectedSkill?: Skill | null;
  selectedSkills?: Skill[];
  onSkillSelect?: (skill: Skill | null) => void;
  onSkillsChange?: (skills: Skill[]) => void;
  model?: string;
  onModelChange?: (model: string) => void;
  showModelSelector?: boolean;
  showSkillInput?: boolean;
  placeholder?: string;
  attachedFiles?: AttachedFile[];
  onFilesChange?: (files: AttachedFile[]) => void;
  onFilesAdd?: (files: File[]) => void;
}

export interface ChatInputCardHandle {
  focus: () => void;
}

export const ChatInputCard = forwardRef<ChatInputCardHandle, ChatInputCardProps>(function ChatInputCard({
  value,
  onChange,
  onSubmit,
  disabled,
  isLoading = false,
  onStop,
  skills = [],
  selectedSkill = null,
  selectedSkills: externalSelectedSkills,
  onSkillSelect,
  onSkillsChange,
  model,
  onModelChange,
  showModelSelector = true,
  showSkillInput = true,
  placeholder = "输入消息...",
  attachedFiles = [],
  onFilesChange,
  onFilesAdd,
}, ref) {
  // Support both single-skill and multi-skill modes
  const isMultiMode = !!onSkillsChange;
  const selectedSkills = externalSelectedSkills ?? (selectedSkill ? [selectedSkill] : []);

  const currentModelLabel =
    MODELS.find((m) => m.value === model)?.label ?? model;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    focus: () => textareaRef.current?.focus(),
  }));

  // Slash-command state
  const [slashActive, setSlashActive] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const [slashStart, setSlashStart] = useState(-1);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  // Skill tag backspace-select state
  const [skillTagHighlighted, setSkillTagHighlighted] = useState(false);

  // File attachment state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cancelRecordingRef = useRef(false);
  const [recordingState, setRecordingState] = useState<"idle" | "recording" | "processing">("idle");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [preferredRecordingMimeType, setPreferredRecordingMimeType] = useState<string | null>(null);

  const handleFilesSelected = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      onFilesAdd?.(files);
    },
    [onFilesAdd]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      if (e.dataTransfer.files.length > 0) {
        handleFilesSelected(e.dataTransfer.files);
      }
    },
    [handleFilesSelected]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of items) {
        if (item.kind === "file") {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        handleFilesSelected(files);
      }
    },
    [handleFilesSelected]
  );

  const removeFile = useCallback(
    (id: string) => {
      onFilesChange?.(attachedFiles.filter((f) => f.id !== id));
    },
    [attachedFiles, onFilesChange]
  );

  const filteredSkills = slashActive
    ? skills.filter((s) =>
        s.name.toLowerCase().includes(slashQuery.toLowerCase())
      )
    : [];

  // Keep highlighted item visible
  useEffect(() => {
    if (!listRef.current) return;
    const item = listRef.current.children[highlightIdx] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [highlightIdx]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [value]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof MediaRecorder === "undefined" ||
      typeof MediaRecorder.isTypeSupported !== "function"
    ) {
      setPreferredRecordingMimeType(null);
      return;
    }

    setPreferredRecordingMimeType(
      getPreferredRecordingMimeType((mimeType) =>
        MediaRecorder.isTypeSupported(mimeType)
      )
    );
  }, []);

  useEffect(() => {
    if (recordingState !== "recording") {
      setRecordingSeconds(0);
      return;
    }

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setRecordingSeconds((Date.now() - startedAt) / 1000);
    }, 200);

    return () => window.clearInterval(timer);
  }, [recordingState]);

  const stopTracks = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  }, []);

  const getVoiceFileExtension = useCallback((mimeType: string) => {
    if (mimeType.includes("mp4")) return "mp4";
    if (mimeType.includes("wav")) return "wav";
    if (mimeType.includes("mpeg")) return "mp3";
    if (mimeType.includes("aac")) return "aac";
    if (mimeType.includes("ogg")) return "ogg";
    return "audio";
  }, []);

  const startRecording = useCallback(async () => {
    if (recordingState !== "idle") return;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      toast.error("当前浏览器不支持语音录音");
      return;
    }

    if (!preferredRecordingMimeType) {
      toast.error("当前浏览器暂不支持语音录音");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, {
        mimeType: preferredRecordingMimeType,
      });

      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        stopTracks();
        setRecordingState("idle");
        toast.error("录音失败，请重试");
      };

      recorder.onstop = () => {
        const canceled = cancelRecordingRef.current;
        const mimeType = recorder.mimeType || preferredRecordingMimeType;
        const chunks = audioChunksRef.current;

        mediaRecorderRef.current = null;
        stopTracks();

        if (canceled || chunks.length === 0) {
          audioChunksRef.current = [];
          cancelRecordingRef.current = false;
          setRecordingState("idle");
          return;
        }

        setRecordingState("processing");

        const file = new File(
          chunks,
          `voice-${Date.now()}.${getVoiceFileExtension(mimeType)}`,
          { type: mimeType }
        );

        audioChunksRef.current = [];
        cancelRecordingRef.current = false;

        try {
          onFilesAdd?.([file]);
        } finally {
          setRecordingState("idle");
        }
      };

      recorder.start();
      setRecordingState("recording");
    } catch {
      stopTracks();
      setRecordingState("idle");
      toast.error("浏览器未授予麦克风权限");
    }
  }, [
    getVoiceFileExtension,
    onFilesAdd,
    preferredRecordingMimeType,
    recordingState,
    stopTracks,
  ]);

  const finishRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const cancelRecording = useCallback(() => {
    cancelRecordingRef.current = true;
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    } else {
      stopTracks();
      setRecordingState("idle");
    }
  }, [stopTracks]);

  const closeSlash = () => {
    setSlashActive(false);
    setSlashQuery("");
    setSlashStart(-1);
  };

  const toggleSkill = (skill: Skill) => {
    if (isMultiMode) {
      const exists = selectedSkills.some((s) => s.id === skill.id);
      if (exists) {
        onSkillsChange!(selectedSkills.filter((s) => s.id !== skill.id));
      } else {
        onSkillsChange!([...selectedSkills, skill]);
      }
    } else {
      // Single mode: toggle on/off
      if (selectedSkill?.id === skill.id) {
        onSkillSelect?.(null);
      } else {
        onSkillSelect?.(skill);
      }
    }
  };

  const removeSkill = (skillId: string) => {
    if (isMultiMode) {
      onSkillsChange!(selectedSkills.filter((s) => s.id !== skillId));
    } else {
      onSkillSelect?.(null);
    }
  };

  const selectSlashSkill = (skill: Skill) => {
    // Remove the typed /query from the input
    const before = value.slice(0, slashStart);
    const after = value.slice(slashStart + 1 + slashQuery.length);
    onChange(before + after);
    toggleSkill(skill);
    closeSlash();
    textareaRef.current?.focus();
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart ?? val.length;
    onChange(val);
    if (skillTagHighlighted) setSkillTagHighlighted(false);

    if (!showSkillInput) return;

    // Detect /query trigger: find the last '/' before cursor with no space after it
    const textBeforeCursor = val.slice(0, cursor);
    const lastSlash = textBeforeCursor.lastIndexOf("/");
    if (lastSlash !== -1) {
      const afterSlash = textBeforeCursor.slice(lastSlash + 1);
      if (!afterSlash.includes(" ") && !afterSlash.includes("\n")) {
        setSlashActive(true);
        setSlashQuery(afterSlash);
        setSlashStart(lastSlash);
        setHighlightIdx(0);
        return;
      }
    }
    closeSlash();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashActive && filteredSkills.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightIdx((i) => Math.min(i + 1, filteredSkills.length - 1));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightIdx((i) => Math.max(i - 1, 0));
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        selectSlashSkill(filteredSkills[highlightIdx]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        closeSlash();
        return;
      }
    }

    // Backspace on empty input: first press highlights last tag, second removes it
    if (e.key === "Backspace" && !value && selectedSkills.length > 0) {
      e.preventDefault();
      if (skillTagHighlighted) {
        const lastSkill = selectedSkills[selectedSkills.length - 1];
        removeSkill(lastSkill.id);
        setSkillTagHighlighted(false);
      } else {
        setSkillTagHighlighted(true);
      }
      return;
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  };

  const isSkillSelected = (id: string) => selectedSkills.some((s) => s.id === id);

  return (
    <div className="w-full max-w-[760px]">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/plain,text/markdown,application/json,audio/wav,audio/x-wav,audio/mp4,audio/aac,audio/mpeg,audio/ogg,audio/opus,.doc,.md,.txt,.json,.xls,.xlsx,.mp3,.wav,.m4a,.aac,.ogg,.opus"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleFilesSelected(e.target.files);
            e.target.value = "";
          }
        }}
      />

      {/* Input card */}
      <div
        className={`rounded-2xl border bg-white transition-colors ${
          isDragging ? "border-gray-400 bg-gray-50" : "border-gray-200/90"
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* File preview strip */}
        <FilePreviewStrip files={attachedFiles} onRemove={removeFile} />

        {/* Textarea row — relative container for slash dropdown */}
        <div className={`relative flex items-center gap-2 px-5 ${attachedFiles.length > 0 ? "pt-2" : "pt-5"} pb-3`}>
          {/* Slash-command dropdown — floats below the input row */}
          {showSkillInput && slashActive && (
            <div
              className="absolute left-0 top-[calc(100%+4px)] w-full max-w-[450px] overflow-hidden rounded-2xl bg-white z-50 shadow-[0_8px_32px_rgba(0,0,0,0.14)]"
            >
              {filteredSkills.length === 0 ? (
                <div className="px-4 py-4 text-[13px] text-gray-400">
                  没有匹配的 Agent
                </div>
              ) : (
                <ul ref={listRef} className="max-h-[320px] overflow-y-auto">
                  {filteredSkills.map((skill, idx) => {
                    const selected = isSkillSelected(skill.id);
                    return (
                      <li key={skill.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            selectSlashSkill(skill);
                          }}
                          onMouseEnter={() => setHighlightIdx(idx)}
                          className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                            idx === highlightIdx ? "bg-gray-100" : "hover:bg-gray-50"
                          }`}
                        >
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                            selected ? "bg-black" : idx === highlightIdx ? "bg-black" : "bg-gray-100"
                          }`}>
                            {selected ? (
                              <svg className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path d="M5 13l4 4L19 7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            ) : (
                              <svg className={`h-3.5 w-3.5 transition-colors ${
                                idx === highlightIdx ? "text-white" : "text-gray-400"
                              }`} viewBox="0 0 24 24" fill="currentColor">
                                <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
                              </svg>
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[14px] font-semibold text-gray-900 truncate leading-snug">
                              {skill.name}
                            </div>
                            {skill.description && (
                              <div className="text-[12px] text-gray-400 truncate leading-snug mt-0.5">
                                {skill.description}
                              </div>
                            )}
                          </div>
                        </button>
                        {/* Divider between items */}
                        {idx < filteredSkills.length - 1 && (
                          <div className="mx-4 border-t border-gray-100" />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
          {/* Search icon */}
          {showSkillInput && (
            <svg
              className="h-[18px] w-[18px] shrink-0 text-gray-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="8" strokeWidth="2.2" />
              <path d="m21 21-4.35-4.35" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          )}

          {/* Selected skill tags */}
          {showSkillInput && selectedSkills.map((skill, idx) => (
            <span
              key={skill.id}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition-colors ${
                skillTagHighlighted && idx === selectedSkills.length - 1
                  ? "bg-black text-white ring-2 ring-gray-400 ring-offset-1"
                  : "bg-black text-white"
              }`}
            >
              <svg className="h-3 w-3 text-white" viewBox="0 0 24 24" fill="currentColor">
                <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
              </svg>
              {skill.name}
              <button
                type="button"
                onClick={() => { removeSkill(skill.id); setSkillTagHighlighted(false); }}
                className="ml-0.5 text-white/70 hover:text-white transition-colors"
              >
                ✕
              </button>
            </span>
          ))}

          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onBlur={closeSlash}
            placeholder={selectedSkills.length > 0 ? "" : placeholder}
            rows={1}
            disabled={disabled}
            className="flex-1 resize-none bg-transparent text-[15px] text-gray-800 placeholder:text-gray-300 focus:outline-none min-h-[26px] max-h-[160px] leading-relaxed disabled:opacity-50"
          />
        </div>

        {/* Divider */}
        <div className="mx-5 border-t border-gray-100" />

        {/* Toolbar row */}
        <div className="flex items-center justify-between px-4 py-3">
          {/* Left tools — attachment button + model selector */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={recordingState !== "idle"}
              onClick={() => fileInputRef.current?.click()}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-30"
              title="添加附件"
            >
              <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          {showModelSelector && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] text-gray-500 hover:bg-gray-50 transition-colors"
                >
                  <span>{currentModelLabel}</span>
                  <svg className="h-3 w-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path d="M6 9l6 6 6-6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-72">
                {MODELS.map((m) => (
                  <DropdownMenuItem
                    key={m.value}
                    onClick={() => onModelChange?.(m.value)}
                    className={`flex flex-col items-start gap-0.5 ${model === m.value ? "bg-accent" : ""}`}
                  >
                    <span className="font-medium">{m.label}</span>
                    <span className="text-[11px] text-muted-foreground leading-tight">{m.description}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          </div>

          {/* Right tools */}
          <div className="flex items-center gap-1">
            {recordingState === "recording" && (
              <div className="flex items-center gap-2 rounded-full bg-red-50 px-3 py-1 text-[12px] text-red-600">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                <span>正在录音 {formatAudioDuration(recordingSeconds) ?? "00:00"}</span>
              </div>
            )}
            {recordingState === "processing" && (
              <div className="flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1 text-[12px] text-gray-500">
                <span className="h-3 w-3 rounded-full border-2 border-gray-300 border-t-gray-500 animate-spin" />
                <span>处理中...</span>
              </div>
            )}
            {recordingState === "recording" ? (
              <>
                <button
                  type="button"
                  onClick={cancelRecording}
                  className="rounded-full border border-gray-200 px-3 py-1.5 text-[12px] text-gray-500 transition-colors hover:bg-gray-50"
                  title="取消录音"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={finishRecording}
                  className="rounded-full bg-red-500 px-3 py-1.5 text-[12px] text-white transition-colors hover:bg-red-600"
                  title="结束录音"
                >
                  结束
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                disabled={disabled || recordingState === "processing" || !preferredRecordingMimeType}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-gray-500 transition-colors hover:border-gray-300 hover:bg-gray-50 disabled:opacity-30"
                title={preferredRecordingMimeType ? "录音" : "当前浏览器暂不支持语音录音"}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M12 16a4 4 0 0 0 4-4V7a4 4 0 1 0-8 0v5a4 4 0 0 0 4 4Z" strokeWidth="2" />
                  <path d="M19 11a7 7 0 1 1-14 0M12 18v3M9 21h6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
            {isLoading && (
              /* Stop */
              <button
                type="button"
                onClick={onStop}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-500 text-white transition-colors hover:bg-gray-600"
                title="停止"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
              </button>
            )}
            {/* Send */}
            <button
              type="button"
              onClick={onSubmit}
              disabled={disabled || recordingState !== "idle" || (!value.trim() && attachedFiles.length === 0)}
              className={`flex h-8 w-8 items-center justify-center rounded-full bg-black text-white transition-colors hover:bg-gray-900 disabled:opacity-30 ${isLoading && !value.trim() && attachedFiles.length === 0 ? "hidden" : ""}`}
              title="发送"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M12 19V5M5 12l7-7 7 7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </div>

    </div>
  );
});
