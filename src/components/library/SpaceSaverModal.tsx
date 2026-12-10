import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Film,
  HardDrive,
  Loader2,
  Minimize2,
  Trash2,
  X,
} from "lucide-react";
import { api, getThumbStreamUrl, subscribeAppEvents } from "../../lib/api";
import { formatBytes, formatDuration } from "../../lib/format";
import type {
  SpaceSaverCandidate,
  SpaceSaverCompressProgressEvent,
} from "../../lib/types";

interface SpaceSaverModalProps {
  open: boolean;
  streamerBaseUrl: string;
  streamerToken: string;
  onClose: () => void;
  onLibraryChanged: () => Promise<void> | void;
}

type SortKey = "largest" | "oldest";

export function SpaceSaverModal({
  open,
  streamerBaseUrl,
  streamerToken,
  onClose,
  onLibraryChanged,
}: SpaceSaverModalProps) {
  const [candidates, setCandidates] = useState<SpaceSaverCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<SortKey>("largest");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"recycle" | "compress" | null>(null);
  const [confirmRecycle, setConfirmRecycle] = useState(false);
  const [compressProgress, setCompressProgress] =
    useState<SpaceSaverCompressProgressEvent | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    setError(null);
    setConfirmRecycle(false);
    try {
      const list = await api.listSpaceSaverCandidates(100);
      setCandidates(list);
      setSelectedIds(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to scan large clips.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setStatusMessage(null);
    setCompressProgress(null);
    void loadCandidates();
  }, [loadCandidates, open]);

  useEffect(() => {
    if (!open) return;
    let unlisten: (() => void) | null = null;
    let active = true;
    void subscribeAppEvents({
      onSpaceSaverCompressProgress: (payload) => {
        if (!active) return;
        setCompressProgress(payload);
      },
    }).then((fn) => {
      if (!active) {
        fn();
      } else {
        unlisten = fn;
      }
    });
    return () => {
      active = false;
      unlisten?.();
    };
  }, [open]);

  const sortedCandidates = useMemo(() => {
    const copy = [...candidates];
    if (sortBy === "oldest") {
      copy.sort((a, b) => a.clip.recordedAt.localeCompare(b.clip.recordedAt));
    } else {
      copy.sort((a, b) => b.clip.fileSizeBytes - a.clip.fileSizeBytes);
    }
    return copy;
  }, [candidates, sortBy]);

  const totalEstimatedSavings = useMemo(
    () => candidates.reduce((sum, c) => sum + Math.max(0, c.estimatedSavingsBytes), 0),
    [candidates]
  );

  const selectedList = useMemo(
    () => candidates.filter((c) => selectedIds.has(c.clip.id)),
    [candidates, selectedIds]
  );

  const selectedTotalBytes = useMemo(
    () => selectedList.reduce((sum, c) => sum + Math.max(0, c.clip.fileSizeBytes), 0),
    [selectedList]
  );

  const hasProtectedSelected = useMemo(
    () => selectedList.some((c) => c.isInProject || c.isProtected || c.clip.isFavorite),
    [selectedList]
  );

  if (!open) return null;

  const toggleSelect = (clipId: string) => {
    setConfirmRecycle(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(clipId)) {
        next.delete(clipId);
      } else {
        next.add(clipId);
      }
      return next;
    });
  };

  const handleRecycle = async () => {
    if (selectedIds.size === 0 || busyAction) return;
    if (!confirmRecycle) {
      setConfirmRecycle(true);
      return;
    }
    setBusyAction("recycle");
    setError(null);
    setStatusMessage(null);
    try {
      const res = await api.recycleClips(Array.from(selectedIds));
      setStatusMessage(
        `Moved ${res.removedCount} clip${res.removedCount === 1 ? "" : "s"} to Recycle Bin (${formatBytes(res.freedBytes)} freed).`
      );
      await onLibraryChanged();
      await loadCandidates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to move clips to Recycle Bin.");
    } finally {
      setBusyAction(null);
      setConfirmRecycle(false);
    }
  };

  const handleBatchCompress = async () => {
    if (selectedIds.size === 0 || busyAction) return;
    setBusyAction("compress");
    setConfirmRecycle(false);
    setError(null);
    setStatusMessage(null);
    setCompressProgress(null);
    try {
      const res = await api.batchCompressClips({ clipIds: Array.from(selectedIds) });
      setStatusMessage(
        `Compressed ${res.compressedCount} clip${res.compressedCount === 1 ? "" : "s"} (${formatBytes(res.freedBytes)} saved).`
      );
      await onLibraryChanged();
      await loadCandidates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch compression failed.");
    } finally {
      setBusyAction(null);
      setCompressProgress(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Space Saver"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!busyAction) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-chrome flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden rounded-[14px] border border-[var(--border-glass-outer)] shadow-[var(--shadow-glass-float)]"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
              Space Saver
            </h2>
            {totalEstimatedSavings > 0 && (
              <span className="font-mono-tabular rounded-full bg-[var(--accent-tint-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                Est. save ~{formatBytes(totalEstimatedSavings)}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={onClose}
            aria-label="Close Space Saver"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--text-secondary)] hover:bg-slate-900/[0.06] disabled:opacity-40 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-white/40 px-4 py-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={candidates.length === 0 || busyAction !== null}
              onClick={() => {
                setConfirmRecycle(false);
                setSelectedIds(new Set(candidates.map((c) => c.clip.id)));
              }}
              className="btn-secondary h-7 px-2.5 text-[11px] [@media(pointer:coarse)]:min-h-[44px]"
            >
              Select All
            </button>
            <button
              type="button"
              disabled={selectedIds.size === 0 || busyAction !== null}
              onClick={() => {
                setConfirmRecycle(false);
                setSelectedIds(new Set());
              }}
              className="btn-secondary h-7 px-2.5 text-[11px] [@media(pointer:coarse)]:min-h-[44px]"
            >
              Clear
            </button>
            <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
              {selectedIds.size} selected · {formatBytes(selectedTotalBytes)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-[var(--border-hairline)] bg-white/70 p-0.5">
            {(
              [
                { id: "largest", label: "Largest" },
                { id: "oldest", label: "Oldest" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`rounded-[6px] px-2.5 py-1 text-[11px] font-semibold transition-colors [@media(pointer:coarse)]:min-h-[44px] ${
                  sortBy === opt.id
                    ? "bg-[var(--accent-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="glint-scroll min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
          {compressProgress && (
            <div className="rounded-[10px] border border-[var(--accent-primary)]/30 bg-[var(--accent-tint-bg)] p-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--accent-text)]">
                <span>
                  Compressing {compressProgress.index + 1}/{compressProgress.total} ({compressProgress.status})
                </span>
                <span className="font-mono-tabular">
                  Saved {formatBytes(compressProgress.savedBytes)}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/70">
                <div
                  className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-150"
                  style={{
                    width: `${
                      compressProgress.total > 0
                        ? Math.round(((compressProgress.index + 1) / compressProgress.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          {statusMessage && (
            <div className="rounded-[8px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800">
              {statusMessage}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
              <p className="mt-2 text-[12px] text-[var(--text-secondary)]">
                Scanning large clips...
              </p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-[12px] font-medium text-rose-600">{error}</p>
              <button
                type="button"
                onClick={() => void loadCandidates()}
                className="btn-secondary mt-3 h-8 px-3 text-[12px]"
              >
                Retry
              </button>
            </div>
          ) : sortedCandidates.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <HardDrive className="h-6 w-6 text-[var(--text-muted)]" aria-hidden="true" />
              <p className="mt-2 text-[13px] font-semibold text-[var(--text-primary)]">
                No large clips found
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Clips over 100 MB will appear here for cleanup or compression.
              </p>
            </div>
          ) : (
            sortedCandidates.map((item) => {
              const checked = selectedIds.has(item.clip.id);
              const title = item.clip.title?.trim() || item.clip.fileName;
              const thumbUrl = getThumbStreamUrl(
                streamerBaseUrl,
                streamerToken,
                item.clip.id,
                item.clip.thumbUrl
              );
              const createdLabel = item.clip.recordedAt.slice(0, 10);
              return (
                <label
                  key={item.clip.id}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[10px] border p-2 transition-colors ${
                    checked
                      ? "border-[var(--accent-primary)] bg-[var(--accent-tint-bg)]/50"
                      : "border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-card-hover)]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={busyAction !== null}
                    onChange={() => toggleSelect(item.clip.id)}
                    className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                  />

                  <div className="relative h-9 w-16 shrink-0 overflow-hidden rounded-[6px] bg-slate-900/10">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                        <Film className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[12px] font-semibold text-[var(--text-primary)]">
                        {title}
                      </span>
                      {item.isInProject && (
                        <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                          In Project
                        </span>
                      )}
                      {(item.clip.isFavorite || item.isProtected) && (
                        <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                          Favorite
                        </span>
                      )}
                    </div>
                    <p className="font-mono-tabular mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {createdLabel} · {formatDuration(item.clip.durationSec)}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-mono-tabular text-[12px] font-semibold text-[var(--text-primary)]">
                      {formatBytes(item.clip.fileSizeBytes)}
                    </p>
                    {item.estimatedSavingsBytes > 0 && (
                      <p className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                        ~{formatBytes(item.estimatedSavingsBytes)} est.
                      </p>
                    )}
                  </div>
                </label>
              );
            })
          )}
        </div>

        {hasProtectedSelected && (
          <div className="flex shrink-0 items-center gap-2 border-t border-amber-200 bg-amber-50/90 px-4 py-1.5 text-[11px] font-medium text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              Warning: selection includes clips marked Favorite or used in an Editor project.
            </span>
          </div>
        )}

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--surface-glass-toolbar)] px-4 py-3">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={onClose}
            className="btn-secondary h-8 px-3 text-[12px] [@media(pointer:coarse)]:min-h-[44px]"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedIds.size === 0 || busyAction !== null}
              onClick={() => void handleRecycle()}
              className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-3 text-[12px] font-semibold transition-colors disabled:opacity-45 [@media(pointer:coarse)]:min-h-[44px] ${
                confirmRecycle
                  ? "border-rose-600 bg-rose-600 text-white hover:bg-rose-700"
                  : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {busyAction === "recycle"
                ? "Moving..."
                : confirmRecycle
                  ? `Confirm Recycle (${selectedIds.size})`
                  : "Move to Recycle Bin"}
            </button>

            <button
              type="button"
              disabled={selectedIds.size === 0 || busyAction !== null}
              onClick={() => void handleBatchCompress()}
              className="btn-primary h-8 gap-1.5 px-3 text-[12px] [@media(pointer:coarse)]:min-h-[44px]"
            >
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              {busyAction === "compress" ? "Compressing..." : "Batch Compress"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
