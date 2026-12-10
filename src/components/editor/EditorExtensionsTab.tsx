import { useEffect, useMemo, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Crosshair, Minus, Plus, Search, X } from "lucide-react";
import { api, isTauriRuntime } from "../../lib/api";
import { makeEditorOverlayId } from "../../lib/editor";
import { formatTimecode } from "../../lib/format";
import type {
  DetectedKillEvent,
  EditorOverlayItem,
  EditorProgressBarOverlayPayload,
  EditorSegment,
  KillScanProgressPayload,
} from "../../lib/types";

interface EditorExtensionsTabProps {
  segments: EditorSegment[];
  activeSegment: EditorSegment | null;
  playheadSec: number;
  totalDurationSec: number;
  overlays: EditorOverlayItem[];
  onAddOverlays: (items: EditorOverlayItem[]) => void;
  onUpdateOverlay: (
    overlayId: string,
    patch: Partial<EditorOverlayItem>,
    options?: { recordHistory?: boolean }
  ) => void;
  onRemoveOverlay: (overlayId: string) => void;
}

const PROGRESS_ACCENT_SWATCHES = ["#1D4ED8", "#14B8A6", "#EF4444", "#F59E0B"] as const;

export function EditorExtensionsTab({
  segments,
  activeSegment,
  playheadSec,
  totalDurationSec,
  overlays,
  onAddOverlays,
  onUpdateOverlay,
  onRemoveOverlay,
}: EditorExtensionsTabProps) {
  const [scanGame, setScanGame] = useState<"valorant" | "cs2">("valorant");
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanJobId, setScanJobId] = useState<string | null>(null);
  const [hasScanned, setHasScanned] = useState(false);
  const [events, setEvents] = useState<DetectedKillEvent[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [syncMarkers, setSyncMarkers] = useState(true);
  const [scanError, setScanError] = useState<string | null>(null);
  const activeJobIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | null = null;
    listen<KillScanProgressPayload>("kill-scan-progress", (event) => {
      const payload = event.payload;
      if (activeJobIdRef.current && payload.jobId !== activeJobIdRef.current) return;
      setScanProgress(Math.max(0, Math.min(1, payload.progress)));
      if (payload.status === "done" || payload.status === "cancelled" || payload.status === "error") {
        setScanning(false);
      }
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const targetSegment = activeSegment ?? segments[0] ?? null;

  const handleFindKills = async (game: "valorant" | "cs2") => {
    if (!targetSegment) return;
    setScanGame(game);
    setScanning(true);
    setScanProgress(0.05);
    setScanError(null);
    setHasScanned(false);

    try {
      const res = await api.scanClipKills({
        clipId: targetSegment.clipId,
        filePath: targetSegment.clip.filePath,
        game,
        startSec: targetSegment.startSec,
        endSec: targetSegment.endSec,
      });
      activeJobIdRef.current = res.jobId;
      setScanJobId(res.jobId);
      setEvents(res.events);
      setSelectedIds(new Set(res.events.map((e) => e.id)));
      setScanProgress(1);
      setHasScanned(true);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Kill scan failed.");
    } finally {
      setScanning(false);
    }
  };

  const handleCancelScan = async () => {
    if (scanJobId) {
      await api.cancelKillScan(scanJobId).catch(() => {});
    }
    activeJobIdRef.current = null;
    setScanning(false);
    setScanProgress(0);
  };

  const handleAddManualKill = (game: "valorant" | "cs2") => {
    const manualId = makeEditorOverlayId();
    const t = Math.max(0, Number(playheadSec.toFixed(2)));
    const nextEvent: DetectedKillEvent = {
      id: manualId,
      timestampSec: t,
      confidence: 1,
      game,
      label: `Kill @ ${formatTimecode(t)}`,
    };
    setEvents((prev) => [...prev, nextEvent]);
    setSelectedIds((prev) => new Set([...prev, manualId]));
    setHasScanned(true);
  };

  const handleAddKillsToTimeline = async () => {
    const chosen = events.filter((ev) => selectedIds.has(ev.id));
    if (chosen.length === 0) return;

    const baseZ = overlays.reduce((m, o) => Math.max(m, o.zIndex + 1), 0);
    const newOverlays: EditorOverlayItem[] = chosen.map((ev, idx) => ({
      id: makeEditorOverlayId(),
      kind: "killfeed",
      startSec: Math.max(0, ev.timestampSec),
      durationSec: 2.5,
      zIndex: baseZ + idx,
      x: 0.78,
      y: 0.14 + (idx % 3) * 0.08,
      scale: 1,
      opacity: 1,
      payload: {
        game: ev.game,
        killer: "You",
        victim: `Enemy #${idx + 1}`,
        weapon: ev.game === "valorant" ? "Vandal" : "AK-47",
        headshot: true,
        teamColor: ev.game === "valorant" ? "teal" : "gold",
      },
    }));

    onAddOverlays(newOverlays);

    if (syncMarkers && targetSegment) {
      for (const ev of chosen) {
        await api
          .createClipMarker({
            clipId: targetSegment.clipId,
            timeSec: ev.timestampSec,
            label: ev.label || `${ev.game.toUpperCase()} Kill`,
            color: "rose",
          })
          .catch(() => {});
      }
    }
  };

  const progressOverlay = useMemo(
    () =>
      overlays.find(
        (o): o is Extract<EditorOverlayItem, { kind: "progress_bar" }> =>
          o.kind === "progress_bar"
      ) ?? null,
    [overlays]
  );

  const toggleProgressBar = () => {
    if (progressOverlay) {
      onRemoveOverlay(progressOverlay.id);
      return;
    }
    const dur = Math.max(1, totalDurationSec || 5);
    const baseZ = overlays.reduce((m, o) => Math.max(m, o.zIndex + 1), 0);
    onAddOverlays([
      {
        id: makeEditorOverlayId(),
        kind: "progress_bar",
        startSec: 0,
        durationSec: dur,
        zIndex: baseZ,
        x: 0.5,
        y: 0.96,
        scale: 1,
        opacity: 1,
        payload: {
          style: "solid",
          heightPx: 8,
          accentColor: "#1D4ED8",
          trackColor: "rgba(15, 23, 42, 0.35)",
          position: "bottom",
        },
      },
    ]);
  };

  const updateProgressPayload = (patch: Partial<EditorProgressBarOverlayPayload>) => {
    if (!progressOverlay) return;
    onUpdateOverlay(progressOverlay.id, {
      payload: { ...progressOverlay.payload, ...patch },
    });
  };

  return (
    <div className="glint-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5">
      {/* Killfeed Scanner Cards: Valorant & CS2 */}
      {(["valorant", "cs2"] as const).map((game) => {
        const title = game === "valorant" ? "Valorant Killfeed" : "CS2 Killfeed";
        const isCurrentGame = scanGame === game;
        return (
          <div
            key={game}
            className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3 shadow-[var(--border-card-specular)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crosshair className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                  {title}
                </span>
                <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-700">
                  Local
                </span>
              </div>
              <button
                type="button"
                disabled={!targetSegment || scanning}
                onClick={() => void handleFindKills(game)}
                className="btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-semibold"
              >
                <Search className="h-3 w-3" aria-hidden="true" />
                Find Kills
              </button>
            </div>

            {scanning && isCurrentGame && (
              <div className="mt-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-secondary)]">Scanning HUD frames...</span>
                  <button
                    type="button"
                    onClick={() => void handleCancelScan()}
                    className="inline-flex items-center gap-0.5 font-medium text-rose-600 hover:underline"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    Cancel
                  </button>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-150"
                    style={{ width: `${Math.round(scanProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {isCurrentGame && scanError && (
              <p className="mt-2 text-[11px] text-rose-600">{scanError}</p>
            )}

            {isCurrentGame && hasScanned && !scanning && (
              <div className="mt-2.5 space-y-2 border-t border-[var(--border-hairline)] pt-2.5">
                {events.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    No kills detected. Add manually below.
                  </p>
                ) : (
                  <div className="max-h-[140px] space-y-1 overflow-y-auto pr-1">
                    {events.map((ev) => {
                      const checked = selectedIds.has(ev.id);
                      return (
                        <label
                          key={ev.id}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2 py-1 text-[11px] hover:bg-slate-900/5"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedIds((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(ev.id);
                                  else next.delete(ev.id);
                                  return next;
                                });
                              }}
                              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                            />
                            <span className="truncate font-medium text-[var(--text-primary)]">
                              {ev.label}
                            </span>
                          </span>
                          <span className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                            {Math.round(ev.confidence * 100)}%
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleAddManualKill(game)}
                    className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--surface-control)] px-2 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Add Manual Kill
                  </button>

                  {events.length > 0 && (
                    <button
                      type="button"
                      disabled={selectedIds.size === 0}
                      onClick={() => void handleAddKillsToTimeline()}
                      className="btn-primary h-7 px-2.5 text-[11px] font-semibold"
                    >
                      Add Kills to Timeline
                    </button>
                  )}
                </div>

                {events.length > 0 && (
                  <label className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={syncMarkers}
                      onChange={(e) => setSyncMarkers(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                    />
                    <span>Sync Clip Markers</span>
                  </label>
                )}
              </div>
            )}

            {(!isCurrentGame || !hasScanned) && !scanning && (
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setScanGame(game);
                    handleAddManualKill(game);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  Add Manual Kill
                </button>
              </div>
            )}
          </div>
        );
      })}

      {/* Progress Bar Extension Card */}
      <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3 shadow-[var(--border-card-specular)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Minus className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <div>
              <p className="text-[12px] font-semibold text-[var(--text-primary)]">
                Progress Bar
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Span timeline duration
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(progressOverlay)}
            aria-label="Enable Progress Bar"
            onClick={toggleProgressBar}
            className={`relative h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors duration-[130ms] ${
              progressOverlay ? "bg-[var(--accent-primary)]" : "bg-slate-900/20"
            }`}
          >
            <span
              className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-[130ms] ${
                progressOverlay ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {progressOverlay && (
          <div className="mt-3 space-y-2.5 border-t border-[var(--border-hairline)] pt-2.5">
            <div>
              <span className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                Style
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(["solid", "pill", "segmented"] as const).map((styleVal) => (
                  <button
                    key={styleVal}
                    type="button"
                    onClick={() => updateProgressPayload({ style: styleVal })}
                    className={`btn-toggle-pill h-7 rounded-[7px] border text-[11px] capitalize ${
                      progressOverlay.payload.style === styleVal
                        ? "border-[var(--accent-primary)] bg-[var(--accent-tint-bg)] font-semibold text-[var(--accent-text)]"
                        : "border-[var(--border-control)] bg-[var(--surface-control)] font-medium text-[var(--text-primary)]"
                    }`}
                  >
                    {styleVal}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                Position
              </span>
              <div className="grid grid-cols-2 gap-1">
                {(["top", "bottom"] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => updateProgressPayload({ position: pos })}
                    className={`btn-toggle-pill h-7 rounded-[7px] border text-[11px] capitalize ${
                      progressOverlay.payload.position === pos
                        ? "border-[var(--accent-primary)] bg-[var(--accent-tint-bg)] font-semibold text-[var(--accent-text)]"
                        : "border-[var(--border-control)] bg-[var(--surface-control)] font-medium text-[var(--text-primary)]"
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[var(--text-secondary)]">Height</span>
                <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                  {progressOverlay.payload.heightPx}px
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={24}
                step={1}
                aria-label="Progress bar height"
                value={progressOverlay.payload.heightPx}
                onChange={(e) => updateProgressPayload({ heightPx: Number(e.target.value) })}
                className="mt-1 w-full accent-[var(--accent-primary)]"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                Accent
              </span>
              <div className="flex items-center gap-1.5">
                {PROGRESS_ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Progress bar accent ${hex}`}
                    onClick={() => updateProgressPayload({ accentColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`h-7 w-7 rounded-full border [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px] ${
                      progressOverlay.payload.accentColor.toUpperCase() === hex
                        ? "border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40"
                        : "border-slate-300"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
