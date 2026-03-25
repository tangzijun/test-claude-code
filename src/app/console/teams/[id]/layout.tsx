"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useTeam } from "@/hooks/use-teams";

const tabs = [
  { label: "概览", href: "" },
  { label: "技能", href: "/skills" },
  // { label: "MCP 服务器", href: "/mcp" },
];

export default function OrgDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const basePath = `/console/teams/${id}`;
  const { data: team } = useTeam(id);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/console/teams"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-2"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          返回团队列表
        </Link>
        <h1 className="text-2xl font-bold">{team?.name ?? "加载中..."}</h1>
        {team?.description && (
          <p className="text-muted-foreground">{team.description}</p>
        )}
      </div>
      <nav className="flex gap-1 border-b">
        {tabs.map((tab) => {
          const tabPath = `${basePath}${tab.href}`;
          // Active: exact match for overview, startsWith for others
          const isActive =
            tab.href === ""
              ? pathname === basePath
              : pathname.startsWith(tabPath);

          return (
            <Link
              key={tab.href}
              href={tabPath}
              className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
                isActive
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
