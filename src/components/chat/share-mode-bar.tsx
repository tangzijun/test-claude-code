"use client";

interface ShareModeBarProps {
  selectedCount: number;
  totalCount: number;
  onCancel: () => void;
  onGenerate: () => void;
  onExportImage: () => void;
  onDownloadPdf: () => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  isGenerating: boolean;
  isExportingImage: boolean;
  isDownloading: boolean;
}

export function ShareModeBar({
  selectedCount,
  totalCount,
  onCancel,
  onGenerate,
  onExportImage,
  onDownloadPdf,
  onSelectAll,
  onDeselectAll,
  isGenerating,
  isExportingImage,
  isDownloading,
}: ShareModeBarProps) {
  const disabled =
    selectedCount === 0 || isGenerating || isDownloading || isExportingImage;
  const allSelected = selectedCount === totalCount;
  return (
    <div className="shrink-0 flex items-center justify-between px-4 py-3 bg-white/80 backdrop-blur-sm border-t border-gray-200/60">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={allSelected ? onDeselectAll : onSelectAll}
          className="rounded-lg px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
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
          onClick={onExportImage}
          disabled={disabled}
          className="flex items-center gap-1.5 rounded-lg border border-gray-900 px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M3.75 19.5h16.5a.75.75 0 0 0 .75-.75V5.25a.75.75 0 0 0-.75-.75H3.75a.75.75 0 0 0-.75.75v13.5c0 .414.336.75.75.75Z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="m3 16.5 4.72-4.72a.75.75 0 0 1 1.06 0l3.44 3.44a.75.75 0 0 0 1.06 0l2.22-2.22a.75.75 0 0 1 1.06 0L21 17.25" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M14.25 8.25h.008v.008h-.008V8.25Z" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {isExportingImage ? "生成中..." : "导出图片"}
        </button>
        <button
          type="button"
          onClick={onDownloadPdf}
          disabled={disabled}
          className="flex items-center gap-1.5 rounded-lg border border-gray-900 px-4 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
          className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isGenerating ? "生成中..." : "生成分享链接"}
        </button>
      </div>
    </div>
  );
}
