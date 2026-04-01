"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthButton } from "@/components/auth/auth-button";
import { AgentBadgeCard } from "@/components/agents/agent-badge-card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChatSkills, type ChatSkill } from "@/hooks/use-skills";
import { groupHomeSkillsByCategory } from "@/lib/home-skill-groups";
import { hasPlatformAccess, type PlatformAccessPermissions } from "@/lib/platform-navigation";
import { cn } from "@/lib/utils";

interface HomeOrg {
  id: string;
  name: string;
  role: string;
}

interface HomeUser {
  id: string;
  name?: string | null;
  image?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
}

interface LoggedInHomeProps {
  user: HomeUser;
  orgs: HomeOrg[];
  currentOrgId: string;
  platformPermissions?: PlatformAccessPermissions | null;
}

function getRoleLabel(role: string | null | undefined) {
  switch (role) {
    case "owner":
      return "拥有者";
    case "admin":
      return "管理员";
    case "agent_admin":
      return "Agent 管理员";
    default:
      return "成员";
  }
}

export function LoggedInHome({
  user,
  orgs,
  currentOrgId,
  platformPermissions = null,
}: LoggedInHomeProps) {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [navigating, setNavigating] = useState<string | null>(null);
  const activeOrgId = currentOrgId;
  const activeOrg = orgs.find((org) => org.id === activeOrgId) ?? orgs[0] ?? null;
  const { data: skills = [], isLoading } = useChatSkills(activeOrgId);

  useEffect(() => {
    setActiveCategory(null);
  }, [activeOrgId]);

  const categories = Array.from(
    new Set(skills.map((skill) => skill.category).filter(Boolean) as string[])
  );

  const keyword = deferredSearch.trim().toLowerCase();
  const filteredSkills = skills.filter((skill) => {
    if (activeCategory && skill.category !== activeCategory) {
      return false;
    }

    if (!keyword) {
      return true;
    }

    return (
      skill.name.toLowerCase().includes(keyword) ||
      skill.description?.toLowerCase().includes(keyword) ||
      skill.jobTitle?.toLowerCase().includes(keyword)
    );
  });
  const groupedSkills =
    activeCategory === null
      ? groupHomeSkillsByCategory(filteredSkills)
      : [
          {
            key: activeCategory ?? "all",
            label: activeCategory ?? "全部",
            skills: filteredSkills,
          },
        ];

  const handleAgentClick = async (skill: ChatSkill) => {
    if (!activeOrgId || navigating) {
      return;
    }

    setNavigating(skill.id);

    try {
      const listRes = await fetch(
        `/api/conversations?orgId=${encodeURIComponent(activeOrgId)}&agentId=${encodeURIComponent(skill.id)}&limit=1`
      );

      if (listRes.ok) {
        const conversations = (await listRes.json()) as Array<{ id: string }>;
        if (conversations.length > 0) {
          router.push(`/orgs/${activeOrgId}/conversations/${conversations[0].id}`);
          return;
        }
      }

      const createRes = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: activeOrgId, agentId: skill.id }),
      });

      if (!createRes.ok) {
        throw new Error("Failed to create conversation");
      }

      const conversation = (await createRes.json()) as { id: string };
      router.push(`/orgs/${activeOrgId}/conversations/${conversation.id}`);
    } catch {
      setNavigating(null);
    }
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-gray-50">
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/95 px-6 py-3 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-black">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="group text-left">
                  <div className="flex items-center gap-1.5 text-base font-semibold text-gray-900">
                    <span className="max-w-52 truncate">
                      {activeOrg?.name ?? "数字分身"}
                    </span>
                    <svg
                      className="h-4 w-4 text-gray-400 transition-colors group-hover:text-gray-700"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
                    </svg>
                  </div>
                  <div className="text-xs text-gray-400">数字分身-Agent工作台</div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {orgs.map((org) => (
                  <DropdownMenuItem
                    key={org.id}
                    onClick={() => {
                      if (org.id !== activeOrgId) {
                        router.push(`/${org.id}`);
                      }
                    }}
                  >
                    {org.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex flex-1 justify-center px-2">
            <div className="relative w-full max-w-2xl">
              <svg
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="8" strokeWidth="2" />
                <path d="m21 21-4.3-4.3" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                placeholder="搜索 Agent..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-2xl border border-gray-200/80 bg-white py-3 pl-10 pr-4 text-sm text-gray-700 placeholder:text-gray-400 focus:border-gray-300 focus:outline-none focus:ring-1 focus:ring-gray-200"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeOrg?.role && (
              <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-500">
                {getRoleLabel(activeOrg.role)}
              </span>
            )}
            <AuthButton
              user={user}
              consoleHref={`/console/${activeOrgId}`}
              showConsoleEntry={activeOrg?.role !== "member"}
              showPlatformEntry={hasPlatformAccess(platformPermissions)}
            />
          </div>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 pt-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-6">
          {categories.length > 0 && (
            <section className="flex justify-center">
              <div className="flex flex-wrap items-center justify-center gap-5">
                <button
                  type="button"
                  onClick={() => setActiveCategory(null)}
                  className={cn(
                    "border-b-2 pb-1 text-sm font-medium transition-colors",
                    activeCategory === null
                      ? "border-black text-gray-700"
                      : "border-transparent text-gray-400 hover:text-gray-600"
                  )}
                >
                  全部
                </button>
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() =>
                      setActiveCategory((current) =>
                        current === category ? null : category
                      )
                    }
                    className={cn(
                      "border-b-2 pb-1 text-sm font-medium transition-colors",
                      activeCategory === category
                        ? "border-black text-gray-700"
                        : "border-transparent text-gray-400 hover:text-gray-600"
                    )}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </section>
          )}

          {isLoading ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              加载 Agent 中...
            </div>
          ) : filteredSkills.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white py-20 text-center">
              <p className="text-gray-500">
                {skills.length === 0 ? "当前企业还没有 Agent" : "没有匹配的 Agent"}
              </p>
              {activeOrgId ? (
                <Link
                  href={`/orgs/${activeOrgId}/agents/new`}
                  className="mt-4 inline-flex rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-900"
                >
                  创建 Agent
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {groupedSkills.map((group) => (
                <section key={group.key} className="flex flex-col gap-4">
                  {activeCategory === null && (
                    <div className="flex items-center gap-3">
                      <h2 className="text-lg font-semibold text-gray-900">
                        {group.label}
                      </h2>
                      <span className="text-sm text-gray-400">
                        {group.skills.length}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    {group.skills.map((skill) => (
                      <button
                        key={skill.id}
                        type="button"
                        disabled={navigating === skill.id}
                        onClick={() => handleAgentClick(skill)}
                        className="text-left transition-transform duration-200 hover:-translate-y-0.5 disabled:opacity-60"
                      >
                        <AgentBadgeCard
                          variant="chat"
                          name={skill.name}
                          avatarId={skill.avatarId}
                          jobTitle={skill.jobTitle}
                          description={skill.description}
                          category={skill.category}
                          meta={
                            skill.creatorName ? `创建者：${skill.creatorName}` : undefined
                          }
                          className="h-full"
                        />
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
