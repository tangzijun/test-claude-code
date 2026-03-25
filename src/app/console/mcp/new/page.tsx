"use client";

import Link from "next/link";
import { McpServerForm } from "@/components/mcp/mcp-server-form";

export default function NewMcpServerPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/console/mcp"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path d="M15 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        返回
      </Link>
      <McpServerForm />
    </div>
  );
}
