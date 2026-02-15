"use client";

import { useRef, useEffect, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Skill {
  id: string;
  name: string;
  description: string | null;
  model: string;
}

const MODELS = [
  { value: "anthropic/claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
  { value: "anthropic/claude-haiku-4-5", label: "Claude Haiku 4.5" },
  { value: "openai/gpt-4o", label: "GPT-4o" },
  { value: "openai/gpt-4o-mini", label: "GPT-4o Mini" },
];

interface ChatInputCardProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  isLoading?: boolean;
  onStop?: () => void;
  skills?: Skill[];
  selectedSkill?: Skill | null;
  onSkillSelect?: (skill: Skill | null) => void;
  model: string;
  onModelChange: (model: string) => void;
  placeholder?: string;
}

export function ChatInputCard({
  value,
  onChange,
  onSubmit,
  disabled,
  isLoading = false,
  onStop,
  skills = [],
  selectedSkill = null,
  onSkillSelect,
  model,
  onModelChange,
  placeholder = "输入 / 选择技能",
}: ChatInputCardProps) {
  const currentModelLabel =
    MODELS.find((m) => m.value === model)?.label ?? model;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Slash-command state
  const [slashActive, setSlashActive] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const [slashStart, setSlashStart] = useState(-1);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  // Skill tag backspace-select state
  const [skillTagHighlighted, setSkillTagHighlighted] = useState(false);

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

  // Reset highlight when list changes
  useEffect(() => {
    setHighlightIdx(0);
  }, [slashQuery]);

  // Reset skill tag highlight when skill changes
  useEffect(() => {
    setSkillTagHighlighted(false);
  }, [selectedSkill]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [value]);

  const closeSlash = () => {
    setSlashActive(false);
    setSlashQuery("");
    setSlashStart(-1);
  };

  const selectSlashSkill = (skill: Skill) => {
    // Remove the typed /query from the input
    const before = value.slice(0, slashStart);
    const after = value.slice(slashStart + 1 + slashQuery.length);
    onChange(before + after);
    onSkillSelect?.(skill);
    closeSlash();
    textareaRef.current?.focus();
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart ?? val.length;
    onChange(val);
    if (skillTagHighlighted) setSkillTagHighlighted(false);

    // Detect /query trigger: find the last '/' before cursor with no space after it
    const textBeforeCursor = val.slice(0, cursor);
    const lastSlash = textBeforeCursor.lastIndexOf("/");
    if (lastSlash !== -1) {
      const afterSlash = textBeforeCursor.slice(lastSlash + 1);
      if (!afterSlash.includes(" ") && !afterSlash.includes("\n")) {
        setSlashActive(true);
        setSlashQuery(afterSlash);
        setSlashStart(lastSlash);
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

    // Backspace on empty input: first press highlights skill tag, second removes it
    if (e.key === "Backspace" && !value && selectedSkill) {
      e.preventDefault();
      if (skillTagHighlighted) {
        onSkillSelect?.(null);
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

  return (
    <div className="w-[760px] max-w-[90%] min-w-[500px]">
      {/* Input card */}
      <div className="rounded-2xl bg-white shadow-[0_4px_24px_rgba(59,130,246,0.18)] border border-white/60">
        {/* Textarea row — relative container for slash dropdown */}
        <div className="relative flex items-center gap-2 px-5 pt-5 pb-3">
          {/* Slash-command dropdown — floats below the input row */}
          {slashActive && (
            <div
              className="absolute left-0 top-[calc(100%+4px)] w-full max-w-[450px] overflow-hidden rounded-2xl bg-white z-50 shadow-[0_8px_32px_rgba(0,0,0,0.14)]"
            >
              {filteredSkills.length === 0 ? (
                <div className="px-4 py-4 text-[13px] text-gray-400">
                  没有匹配的技能
                </div>
              ) : (
                <ul ref={listRef} className="max-h-[320px] overflow-y-auto">
                  {filteredSkills.map((skill, idx) => (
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
                          idx === highlightIdx ? "bg-blue-500" : "bg-gray-100"
                        }`}>
                          <svg className={`h-3.5 w-3.5 transition-colors ${
                            idx === highlightIdx ? "text-white" : "text-gray-400"
                          }`} viewBox="0 0 24 24" fill="currentColor">
                            <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
                          </svg>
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
                  ))}
                </ul>
              )}
            </div>
          )}
          {/* Search icon */}
          <svg
            className="h-[18px] w-[18px] shrink-0 text-gray-300"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <circle cx="11" cy="11" r="8" strokeWidth="2.2" />
            <path d="m21 21-4.35-4.35" strokeWidth="2.2" strokeLinecap="round" />
          </svg>

          {/* Selected skill tag */}
          {selectedSkill && (
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition-colors ${
              skillTagHighlighted
                ? "bg-blue-600 text-white ring-2 ring-blue-400 ring-offset-1"
                : "bg-blue-500 text-white"
            }`}>
              <svg className="h-3 w-3 text-white" viewBox="0 0 24 24" fill="currentColor">
                <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
              </svg>
              {selectedSkill.name}
              <button
                type="button"
                onClick={() => { onSkillSelect?.(null); setSkillTagHighlighted(false); }}
                className="ml-0.5 text-white/70 hover:text-white transition-colors"
              >
                ✕
              </button>
            </span>
          )}

          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onBlur={closeSlash}
            placeholder={selectedSkill ? "" : placeholder}
            rows={1}
            disabled={disabled}
            className="flex-1 resize-none bg-transparent text-[15px] text-gray-800 placeholder:text-gray-300 focus:outline-none min-h-[26px] max-h-[160px] leading-relaxed disabled:opacity-50"
          />
        </div>

        {/* Divider */}
        <div className="mx-5 border-t border-gray-100" />

        {/* Toolbar row */}
        <div className="flex items-center justify-between px-4 py-3">
          {/* Left tools — model selector */}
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
            <DropdownMenuContent align="start" className="w-48">
              {MODELS.map((m) => (
                <DropdownMenuItem
                  key={m.value}
                  onClick={() => onModelChange(m.value)}
                  className={model === m.value ? "bg-accent" : ""}
                >
                  {m.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Right tools */}
          <div className="flex items-center gap-1">
            {isLoading ? (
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
            ) : (
              /* Send */
              <button
                type="button"
                onClick={onSubmit}
                disabled={disabled || !value.trim()}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500 text-white transition-colors hover:bg-blue-600 disabled:opacity-30"
                title="发送"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M12 19V5M5 12l7-7 7 7" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
