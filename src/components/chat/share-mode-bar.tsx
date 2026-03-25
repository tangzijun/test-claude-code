"use client";

interface ShareModeBarProps {
  selectedCount: number;
  totalCount: number;
  onCancel: () => void;
  onGenerate: () => void;
  onDownloadPdf: () => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  isGenerating: boolean;
  isDownloading: boolean;
}

export function ShareModeBar({
  selectedCount,
  totalCount,
  onCancel,
  onGenerate,
  onDownloadPdf,
  onSelectAll,
  onDeselectAll,
  isGenerating,
  isDownloading,
}: ShareModeBarProps) {
  const disabled = selectedCount === 0 || isGenerating || isDownloading;
  const allSelected = selectedCount === totalCount;
  return (
    <div className="shrink-0 flex items-center justify-between px-4 py-3 bg-white/80 backdrop-blur-sm border-t border-gray-200/60">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={allSelected ? onDeselectAll : onSelectAll}
          className="rounded-lg px-3 py-1.5 text-sm text-blue-500 hover:bg-blue-50 transition-colors"
        >
          {allSelected ? "取消全选" : "全选"}
        </button>
        <span className="text-sm text-gray-600">
          已选择{" "}
          <span className="font-semibold text-gray-900">{selectedCount}</span>
          {" / "}
          {totalCount} 条消息
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 transition-colors"
        >
          取消
        </button>
        <button
          type="button"
          onClick={onDownloadPdf}
          disabled={disabled}
          className="flex items-center gap-1.5 rounded-lg border border-blue-500 px-4 py-2 text-sm font-medium text-blue-500 hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M12 15V3m0 12-4-4m4 4 4-4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M2 17l.621 2.485A2 2 0 0 0 4.561 21H19.44a2 2 0 0 0 1.94-1.515L22 17" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {isDownloading ? "生成中..." : "下载 PDF"}
        </button>
        <button
          type="button"
          onClick={onGenerate}
          disabled={disabled}
          className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isGenerating ? "生成中..." : "生成分享链接"}
        </button>
      </div>
    </div>
  );
}
