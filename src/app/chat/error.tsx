"use client";

import { useEffect } from "react";

export default function ChatError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[chat error]", error);
  }, [error]);

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#e8f0fe] px-4 text-center">
      <h2 className="text-xl font-semibold text-gray-700">页面加载出错</h2>
      <p className="text-sm text-gray-500">服务暂时出现问题，请重试</p>
      <button
        onClick={reset}
        className="rounded-lg bg-blue-500 px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-600"
      >
        重试
      </button>
    </div>
  );
}
