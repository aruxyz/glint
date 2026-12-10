import { useState } from "react";
import { Check, Copy, FolderOpen, Loader2, Sparkles } from "lucide-react";
import { api, isTauriRuntime } from "../lib/api";
import { formatBytes } from "../lib/format";
import type { ExportAnimatedResult } from "../lib/types";

interface QuickAnimatedExportPanelProps {
  clipId: string | null;
  startSec?: number | null;
  endSec?: number | null;
  compact?: boolean;
}

export function QuickAnimatedExportPanel({
  clipId,
  startSec = null,
  endSec = null,
  compact = false,
}: QuickAnimatedExportPanelProps) {
  const [format, setFormat] = useState<"gif" | "webp">("gif");
  const [fps, setFps] = useState<15 | 24>(15);
  const [maxWidth, setMaxWidth] = useState<480 | 720>(480);
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<ExportAnimatedResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inTauri = isTauriRuntime();

  const handleExport = async () => {
    if (!clipId || exporting || !inTauri) return;
    setExporting(true);
    setError(null);
    setResult(null);
    setCopied(false);
    try {
      const res = await api.exportClipAnimated({
        clipId,
        startSec,
        endSec,
        format,
        fps,
        maxWidth,
      });
      setResult(res);
      try {
        await api.copyFileToClipboard(res.outputPath);
        setCopied(true);
      } catch {
        // Clipboard copy is best-effort.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export animated loop.");
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await api.copyFileToClipboard(result.outputPath);
      setCopied(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to copy file.");
    }
  };

  const handleOpenFolder = async () => {
    if (!result) return;
    try {
      await api.openInExplorer(result.outputPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open folder.");
    }
  };

  return (
    <div className={compact ? "space-y-2.5" : "space-y-2"}>
      <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-[var(--border-hairline)] bg-white/70 p-0.5">
        {(
          [
            { id: "gif", label: "GIF" },
            { id: "webp", label: "WebP" },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              setFormat(opt.id);
              setResult(null);
            }}
            className={`h-7 rounded-[6px] text-[11px] font-semibold transition-colors [@media(pointer:coarse)]:min-h-[44px] ${
              format === opt.id
                ? "bg-[var(--accent-primary)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <div className="grid grid-cols-2 gap-0.5 rounded-[8px] border border-[var(--border-hairline)] bg-white/70 p-0.5">
          {([15, 24] as const).map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setFps(val)}
              className={`h-7 rounded-[6px] text-[10px] font-semibold transition-colors [@media(pointer:coarse)]:min-h-[44px] ${
                fps === val
                  ? "bg-[var(--surface-control-hover)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {val} FPS
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-0.5 rounded-[8px] border border-[var(--border-hairline)] bg-white/70 p-0.5">
          {([480, 720] as const).map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setMaxWidth(val)}
              className={`h-7 rounded-[6px] text-[10px] font-semibold transition-colors [@media(pointer:coarse)]:min-h-[44px] ${
                maxWidth === val
                  ? "bg-[var(--surface-control-hover)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {val}p
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={!clipId || exporting || !inTauri}
        title={!inTauri ? "Export requires Glint desktop app" : undefined}
        onClick={() => void handleExport()}
        className="btn-primary h-8 w-full gap-1.5 text-[12px] [@media(pointer:coarse)]:min-h-[44px]"
      >
        {exporting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {exporting ? "Exporting..." : "Export & Copy File"}
      </button>

      {error && <p className="text-[11px] font-medium text-rose-600">{error}</p>}

      {result && (
        <div className="rounded-[8px] border border-emerald-200 bg-emerald-50/90 p-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-emerald-800">
            <span className="flex items-center gap-1">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Ready{copied ? " (Copied)" : ""}
            </span>
            <span className="font-mono-tabular text-[10px] text-emerald-700">
              {formatBytes(result.sizeBytes)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="btn-secondary h-7 flex-1 gap-1 px-2 text-[11px] [@media(pointer:coarse)]:min-h-[44px]"
            >
              <Copy className="h-3 w-3" aria-hidden="true" />
              Copy File
            </button>
            <button
              type="button"
              onClick={() => void handleOpenFolder()}
              className="btn-secondary h-7 flex-1 gap-1 px-2 text-[11px] [@media(pointer:coarse)]:min-h-[44px]"
            >
              <FolderOpen className="h-3 w-3" aria-hidden="true" />
              Open Folder
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
