"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AuthButton } from "@/components/auth/auth-button";
import { ChatInputCard } from "@/components/chat/chat-input-card";
import type { User } from "@supabase/supabase-js";

interface Skill {
  id: string;
  name: string;
  description: string | null;
  model: string;
}

export default function ChatPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  const [input, setInput] = useState("");
  const [model, setModel] = useState("anthropic/claude-sonnet-4-5");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    fetch("/api/skills/list")
      .then((res) => res.json())
      .then(setSkills)
      .catch(() => {});
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => setCompanyName(data?.companyName ?? null))
      .catch(() => {});
  }, []);

  const handleSubmit = async () => {
    if (!input.trim() || creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skillId: selectedSkill?.id ?? null }),
      });
      if (!res.ok) throw new Error("Failed to create conversation");
      const conversation = await res.json();
      const params = new URLSearchParams({ q: input.trim(), model });
      router.push(`/chat/${conversation.id}?${params.toString()}`);
    } catch {
      setCreating(false);
    }
  };


  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#e8f0fe]">
      {/* Top-right user menu */}
      <div className="fixed top-4 right-4 z-10 flex items-center gap-3">
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
        >
        </button>
        {user && <AuthButton user={user} />}
      </div>

      {/* Center content */}
      <div className="flex flex-col items-center gap-5 px-4">
        {/* Avatar */}
        <div className="flex h-[56px] w-[56px] items-center justify-center rounded-full bg-blue-400 shadow-sm">
          {selectedSkill ? (
            <svg className="h-[26px] w-[26px] text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
            </svg>
          ) : (
            /* Filled speech bubble icon */
            <svg
              className="h-[26px] w-[26px] text-white"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 2C6.477 2 2 6.145 2 11.243c0 2.906 1.378 5.51 3.548 7.25L4.5 22l4.196-2.098A10.7 10.7 0 0 0 12 20.486c5.523 0 10-4.145 10-9.243S17.523 2 12 2Z" />
            </svg>
          )}
        </div>

        {/* Welcome message */}
        <div className="text-center -mt-1">
          <h1 className="text-3xl font-semibold text-gray-700 tracking-tight">
          {companyName}
          <p className="mt-2 text-lg text-gray-400">企业技能平台</p>
          </h1>
        </div>

        {/* Input card */}
        <ChatInputCard
          value={input}
          onChange={setInput}
          onSubmit={handleSubmit}
          disabled={creating}
          skills={skills}
          selectedSkill={selectedSkill}
          onSkillSelect={setSelectedSkill}
          model={model}
          onModelChange={setModel}
        />

        {/* Skill tags */}
        {skills.length === 0 ? (
          <p className="text-sm text-gray-400">
            还没有技能？{" "}
            <button
              type="button"
              onClick={() => router.push("/dashboard/skills/new")}
              className="text-blue-500 hover:underline"
            >
              创建第一个
            </button>
          </p>
        ) : (
          <div className="flex flex-wrap justify-center gap-2 max-w-[760px]">
            {skills.map((skill) => (
              <button
                key={skill.id}
                type="button"
                onClick={() =>
                  setSelectedSkill(
                    selectedSkill?.id === skill.id ? null : skill
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium bg-white/70 text-gray-600 hover:bg-white hover:text-gray-900 shadow-sm transition-colors"
              >
                <svg className="h-3 w-3 text-gray-400" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
                </svg>
                {skill.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => router.push("/dashboard/skills/new")}
              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white/70 text-gray-500 hover:bg-white hover:text-gray-900 shadow-sm transition-colors"
            >
              <svg className="h-3.5 w-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M12 5v14M5 12h14" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
