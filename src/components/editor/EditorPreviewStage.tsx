import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Film, Pause, Play } from "lucide-react";
import { getAudioStreamUrl, getVideoStreamUrl } from "../../lib/api";
import {
  computeColorPreviewFilter,
  DEFAULT_FACECAM_LAYOUT,
  getFramingObjectClass,
  normalizeFacecamLayout,
} from "../../lib/editor";
import { useEditorAudioPreview } from "../../hooks/useEditorAudioPreview";
import type {
  EditorAudioLayer,
  EditorExportOptions,
  EditorOverlayItem,
  EditorSegment,
  FacecamLayoutConfig,
} from "../../lib/types";
import {
  KillfeedBannerRenderer,
  ProgressBarOverlayRenderer,
} from "./OverlayRenderers";

interface EditorPreviewStageProps {
  segments: EditorSegment[];
  audioLayers: EditorAudioLayer[];
  playheadSec: number;
  totalDurationSec?: number;
  activeIndex: number;
  activeSegment: EditorSegment | null;
  outgoingSegment: EditorSegment | null;
  crossfadeProgress: number | null;
  edgeFadeOpacity?: number;
  clipLocalTimeSec: number;
  outgoingClipLocalTimeSec: number;
  isPlaying: boolean;
  streamerBaseUrl: string;
  streamerToken: string;
  pulseIcon: "play" | "pause" | null;
  showVerticalGuide: boolean;
  exportOptions: EditorExportOptions;
  overlays?: EditorOverlayItem[];
  selectedOverlayId?: string | null;
  onSelectOverlay?: (overlayId: string | null) => void;
  onUpdateOverlay?: (
    overlayId: string,
    patch: Partial<EditorOverlayItem>,
    options?: { recordHistory?: boolean }
  ) => void;
  onUpdateFacecamLayout?: (patch: Partial<FacecamLayoutConfig>) => void;
  onBeginHistoryTransaction?: () => void;
  onCommitHistoryTransaction?: () => void;
  onTogglePlay: () => void;
  onOpenClipPicker: () => void;
}

function syncAudioElementsForSegment(
  segment: EditorSegment,
  videoEl: HTMLVideoElement | null,
  audioCtx: AudioContext | null,
  audioEls: Map<number, HTMLAudioElement>,
  gainNodes: Map<number, GainNode>,
  localTime: number,
  isPlaying: boolean,
  volumeScale = 1
) {
  const isMultiTrack = segment.audioMix.length > 1 && audioEls.size > 1;
  const masterScale = segment.masterMuted
    ? 0
    : Math.min(1, Math.max(0, segment.masterVolume / 100));

  if (isMultiTrack) {
    if (videoEl) videoEl.muted = true;
    for (const mix of segment.audioMix) {
      const gain = gainNodes.get(mix.trackOrder);
      const el = audioEls.get(mix.trackOrder);
      if (gain) {
        gain.gain.value = (mix.muted ? 0 : mix.volume) * masterScale * volumeScale;
      }
      if (el) {
        el.playbackRate = segment.speed;
        if (Math.abs(el.currentTime - localTime) > 0.25) {
          el.currentTime = localTime;
        }
        if (isPlaying && el.paused) {
          el.play().catch(() => {});
        } else if (!isPlaying && !el.paused) {
          el.pause();
        }
      }
    }
    if (isPlaying && audioCtx?.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  } else if (videoEl) {
    const primary = segment.audioMix[0];
    const trackScale = primary ? (primary.muted ? 0 : Math.min(1, primary.volume)) : 1;
    const vol = Math.min(1, Math.max(0, masterScale * trackScale * volumeScale));
    videoEl.muted = vol <= 0;
    videoEl.volume = vol;
  }
}

export function EditorPreviewStage({
  segments,
  audioLayers,
  playheadSec,
  totalDurationSec = 0,
  activeIndex,
  activeSegment,
  outgoingSegment,
  crossfadeProgress,
  edgeFadeOpacity = 1,
  clipLocalTimeSec,
  outgoingClipLocalTimeSec,
  isPlaying,
  streamerBaseUrl,
  streamerToken,
  pulseIcon,
  showVerticalGuide,
  exportOptions,
  overlays = [],
  selectedOverlayId = null,
  onSelectOverlay,
  onUpdateOverlay,
  onUpdateFacecamLayout,
  onBeginHistoryTransaction,
  onCommitHistoryTransaction,
  onTogglePlay,
  onOpenClipPicker,
}: EditorPreviewStageProps) {
  useEditorAudioPreview({
    audioLayers,
    playheadSec,
    isPlaying,
    streamerBaseUrl,
    streamerToken,
  });
  const primaryVideoRef = useRef<HTMLVideoElement>(null);
  const outgoingVideoRef = useRef<HTMLVideoElement>(null);
  const facecamVideoRef = useRef<HTMLVideoElement>(null);
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const verticalFrameRef = useRef<HTMLDivElement>(null);
  const [overlayDrag, setOverlayDrag] = useState<{
    overlayId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [circleDrag, setCircleDrag] = useState<{
    mode: "move" | "resize";
    startX: number;
    startY: number;
    origCenterX: number;
    origCenterY: number;
    origDiameter: number;
  } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioElsRef = useRef<Map<number, HTMLAudioElement>>(new Map());
  const gainNodesRef = useRef<Map<number, GainNode>>(new Map());
  const savedPrimaryHiddenTimeRef = useRef<number | null>(null);
  const savedOutgoingHiddenTimeRef = useRef<number | null>(null);

  const activeClipId = activeSegment?.clipId ?? "";
  const activeTrackCount = activeSegment?.audioMix.length ?? 0;

  useEffect(() => {
    const cleanup = () => {
      for (const el of audioElsRef.current.values()) {
        el.pause();
        el.src = "";
      }
      audioElsRef.current.clear();
      gainNodesRef.current.clear();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };

    cleanup();
    if (!activeClipId || activeTrackCount < 2 || !streamerBaseUrl) {
      return cleanup;
    }

    const ctx = new window.AudioContext();
    audioCtxRef.current = ctx;

    for (let idx = 0; idx < activeTrackCount; idx += 1) {
      const audioEl = new Audio();
      audioEl.crossOrigin = "anonymous";
      audioEl.preload = "auto";
      audioEl.src = getAudioStreamUrl(streamerBaseUrl, streamerToken, activeClipId, idx);
      const srcNode = ctx.createMediaElementSource(audioEl);
      const gainNode = ctx.createGain();
      srcNode.connect(gainNode);
      gainNode.connect(ctx.destination);
      audioElsRef.current.set(idx, audioEl);
      gainNodesRef.current.set(idx, gainNode);
    }

    return cleanup;
  }, [activeClipId, activeTrackCount, streamerBaseUrl, streamerToken]);

  useEffect(() => {
    const video = primaryVideoRef.current;
    if (!video || !activeSegment) return;

    video.playbackRate = activeSegment.speed;
    if (Math.abs(video.currentTime - clipLocalTimeSec) > (isPlaying ? 0.35 : 0.05)) {
      if (video.readyState >= 1) {
        video.currentTime = clipLocalTimeSec;
      }
    }

    const fadeInVolume =
      crossfadeProgress !== null ? Math.min(1, Math.max(0, crossfadeProgress)) : 1;
    syncAudioElementsForSegment(
      activeSegment,
      video,
      audioCtxRef.current,
      audioElsRef.current,
      gainNodesRef.current,
      clipLocalTimeSec,
      isPlaying,
      fadeInVolume
    );

    if (isPlaying && !document.hidden && video.paused) {
      video.play().catch(() => {});
    } else if ((!isPlaying || document.hidden) && !video.paused) {
      video.pause();
    }

    const facecamVideo = facecamVideoRef.current;
    if (facecamVideo && activeSegment) {
      facecamVideo.muted = true;
      facecamVideo.playbackRate = activeSegment.speed;
      if (Math.abs(facecamVideo.currentTime - clipLocalTimeSec) > (isPlaying ? 0.35 : 0.05)) {
        if (facecamVideo.readyState >= 1) {
          facecamVideo.currentTime = clipLocalTimeSec;
        }
      }
      if (isPlaying && !document.hidden && facecamVideo.paused) {
        facecamVideo.play().catch(() => {});
      } else if ((!isPlaying || document.hidden) && !facecamVideo.paused) {
        facecamVideo.pause();
      }
    }
  }, [activeSegment, clipLocalTimeSec, crossfadeProgress, isPlaying]);

  useEffect(() => {
    const video = outgoingVideoRef.current;
    if (!video || !outgoingSegment || crossfadeProgress === null) return;
    video.playbackRate = outgoingSegment.speed;
    const outVol = Math.max(0, Math.min(1, 1 - crossfadeProgress));
    video.volume = outgoingSegment.masterMuted
      ? 0
      : outVol * Math.min(1, Math.max(0, outgoingSegment.masterVolume / 100));
    video.muted = video.volume <= 0;
    if (Math.abs(video.currentTime - outgoingClipLocalTimeSec) > 0.35 && video.readyState >= 1) {
      video.currentTime = outgoingClipLocalTimeSec;
    }
    if (isPlaying && !document.hidden && video.paused) {
      video.play().catch(() => {});
    } else if ((!isPlaying || document.hidden) && !video.paused) {
      video.pause();
    }
  }, [outgoingSegment, outgoingClipLocalTimeSec, crossfadeProgress, isPlaying]);

  const primarySrc =
    activeSegment && streamerBaseUrl
      ? getVideoStreamUrl(streamerBaseUrl, streamerToken, activeSegment.clipId)
      : "";
  const outgoingSrc =
    outgoingSegment && crossfadeProgress !== null && streamerBaseUrl
      ? getVideoStreamUrl(streamerBaseUrl, streamerToken, outgoingSegment.clipId)
      : "";

  const isCrossfading =
    Boolean(outgoingSegment) &&
    crossfadeProgress !== null &&
    crossfadeProgress >= 0 &&
    crossfadeProgress <= 1;

  useEffect(() => {
    savedPrimaryHiddenTimeRef.current = null;
  }, [primarySrc]);

  useEffect(() => {
    savedOutgoingHiddenTimeRef.current = null;
  }, [outgoingSrc]);

  useEffect(() => {
    const onVisibilityChange = () => {
      const primary = primaryVideoRef.current;
      const outgoing = outgoingVideoRef.current;

      if (document.hidden) {
        if (primary && primarySrc) {
          savedPrimaryHiddenTimeRef.current = Number.isFinite(primary.currentTime)
            ? primary.currentTime
            : clipLocalTimeSec;
          primary.pause();
          primary.removeAttribute("src");
          primary.load();
        }
        if (outgoing && outgoingSrc && isCrossfading) {
          savedOutgoingHiddenTimeRef.current = Number.isFinite(outgoing.currentTime)
            ? outgoing.currentTime
            : outgoingClipLocalTimeSec;
          outgoing.pause();
          outgoing.removeAttribute("src");
          outgoing.load();
        }
        for (const el of audioElsRef.current.values()) {
          if (!el.paused) el.pause();
        }
      } else {
        if (primary && primarySrc && savedPrimaryHiddenTimeRef.current !== null) {
          if (primary.getAttribute("src") !== primarySrc) {
            primary.setAttribute("src", primarySrc);
            primary.load();
          } else if (primary.readyState >= 1) {
            primary.currentTime = savedPrimaryHiddenTimeRef.current;
            savedPrimaryHiddenTimeRef.current = null;
          }
        }
        if (outgoing && outgoingSrc && isCrossfading && savedOutgoingHiddenTimeRef.current !== null) {
          if (outgoing.getAttribute("src") !== outgoingSrc) {
            outgoing.setAttribute("src", outgoingSrc);
            outgoing.load();
          } else if (outgoing.readyState >= 1) {
            outgoing.currentTime = savedOutgoingHiddenTimeRef.current;
            savedOutgoingHiddenTimeRef.current = null;
          }
        }
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [clipLocalTimeSec, isCrossfading, outgoingClipLocalTimeSec, outgoingSrc, primarySrc]);

  // Overlay drag-to-reposition on stage
  useEffect(() => {
    if (!overlayDrag || !onUpdateOverlay) return;
    const onMove = (e: PointerEvent) => {
      const container = stageContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dx = (e.clientX - overlayDrag.startX) / rect.width;
      const dy = (e.clientY - overlayDrag.startY) / rect.height;
      onUpdateOverlay(
        overlayDrag.overlayId,
        {
          x: Math.max(0.05, Math.min(0.95, overlayDrag.origX + dx)),
          y: Math.max(0.05, Math.min(0.95, overlayDrag.origY + dy)),
        },
        { recordHistory: false }
      );
    };
    const onUp = () => {
      setOverlayDrag(null);
      onCommitHistoryTransaction?.();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [onCommitHistoryTransaction, onUpdateOverlay, overlayDrag]);

  // Circle facecam drag & resize on stage
  useEffect(() => {
    if (!circleDrag || !onUpdateFacecamLayout) return;
    const onMove = (e: PointerEvent) => {
      const frame = verticalFrameRef.current;
      if (!frame) return;
      const rect = frame.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (circleDrag.mode === "move") {
        const dx = (e.clientX - circleDrag.startX) / rect.width;
        const dy = (e.clientY - circleDrag.startY) / rect.height;
        onUpdateFacecamLayout({
          circleCenterX: Math.max(0.1, Math.min(0.9, circleDrag.origCenterX + dx)),
          circleCenterY: Math.max(0.1, Math.min(0.9, circleDrag.origCenterY + dy)),
        });
      } else {
        const dx = (e.clientX - circleDrag.startX) / rect.width;
        onUpdateFacecamLayout({
          circleDiameterRatio: Math.max(0.15, Math.min(0.45, circleDrag.origDiameter + dx)),
        });
      }
    };
    const onUp = () => setCircleDrag(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [circleDrag, onUpdateFacecamLayout]);

  const activeOverlays = useMemo(() => {
    return overlays
      .filter((o) => playheadSec >= o.startSec && playheadSec <= o.startSec + o.durationSec)
      .sort((a, b) => a.zIndex - b.zIndex);
  }, [overlays, playheadSec]);

  const facecamLayout = useMemo(
    () => normalizeFacecamLayout(exportOptions.facecamLayout ?? DEFAULT_FACECAM_LAYOUT),
    [exportOptions.facecamLayout]
  );
  const isFacecamSplit =
    exportOptions.vertical916 && exportOptions.verticalStyle === "facecam_split";
  const isFacecamCircle =
    exportOptions.vertical916 && exportOptions.verticalStyle === "facecam_circle";

  const activeColorFilter = activeSegment
    ? computeColorPreviewFilter(
        activeSegment.vibrance,
        activeSegment.saturation,
        exportOptions.colorGrade
      )
    : "none";
  const activeFramingClass = activeSegment
    ? getFramingObjectClass(activeSegment.framing)
    : "object-contain";

  const outgoingColorFilter = outgoingSegment
    ? computeColorPreviewFilter(
        outgoingSegment.vibrance,
        outgoingSegment.saturation,
        exportOptions.colorGrade
      )
    : "none";
  const outgoingFramingClass = outgoingSegment
    ? getFramingObjectClass(outgoingSegment.framing)
    : "object-contain";

  return (
    <div
      ref={stageContainerRef}
      data-testid="editor-preview-stage"
      className={`relative flex min-h-[180px] flex-1 items-center justify-center overflow-hidden rounded-[12px] ${
        segments.length === 0
          ? "border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-[var(--border-card-specular),var(--shadow-card-rest)]"
          : "bg-[var(--surface-cinema-frame)]"
      }`}
    >
      {segments.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-white/80 text-[var(--text-secondary)] shadow-[var(--border-card-specular)]">
            <Film className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-[14px] font-semibold text-[var(--text-primary)]">
            No segments in timeline
          </p>
          <p className="mt-1 max-w-[320px] text-[12px] text-[var(--text-secondary)]">
            Send a trimmed range from Player or pick clips from your library to start editing.
          </p>
          <button
            type="button"
            onClick={onOpenClipPicker}
            className="btn-primary mt-4 h-9 px-4 text-[13px]"
          >
            Add from Library
          </button>
        </div>
      ) : (
        <>
          {outgoingSrc && isCrossfading && (
            <video
              ref={outgoingVideoRef}
              src={outgoingSrc}
              playsInline
              preload="metadata"
              onLoadedMetadata={(e) => {
                const targetTime = savedOutgoingHiddenTimeRef.current ?? outgoingClipLocalTimeSec;
                savedOutgoingHiddenTimeRef.current = null;
                e.currentTarget.currentTime = targetTime;
                e.currentTarget.playbackRate = outgoingSegment?.speed ?? 1;
              }}
              style={{
                opacity: Math.max(0, 1 - (crossfadeProgress ?? 0)) * edgeFadeOpacity,
                filter: outgoingColorFilter === "none" ? undefined : outgoingColorFilter,
              }}
              className={`pointer-events-none absolute inset-0 h-full w-full ${outgoingFramingClass}`}
            />
          )}

          {primarySrc ? (
            <video
              ref={primaryVideoRef}
              data-testid="editor-preview-video"
              key={activeSegment?.clipId}
              src={primarySrc}
              playsInline
              preload="metadata"
              onClick={onTogglePlay}
              onLoadedMetadata={(e) => {
                const targetTime = savedPrimaryHiddenTimeRef.current ?? clipLocalTimeSec;
                savedPrimaryHiddenTimeRef.current = null;
                e.currentTarget.currentTime = targetTime;
                e.currentTarget.playbackRate = activeSegment?.speed ?? 1;
              }}
              style={{
                opacity: (isCrossfading ? Math.min(1, crossfadeProgress ?? 1) : 1) * edgeFadeOpacity,
                filter: activeColorFilter === "none" ? undefined : activeColorFilter,
              }}
              className={`h-full max-h-full w-full cursor-pointer ${activeFramingClass}`}
            />
          ) : (
            <button
              type="button"
              onClick={onTogglePlay}
              className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-200"
            >
              <span className="text-[14px] font-semibold">
                {activeSegment?.clip.title || activeSegment?.clip.fileName}
              </span>
              <span className="text-[12px] text-slate-400">
                Preview stream unavailable in standalone browser mode.
              </span>
            </button>
          )}

          {showVerticalGuide && !isFacecamSplit && !isFacecamCircle && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              {exportOptions.verticalStyle === "crop" && (
                <div className="absolute inset-0 flex justify-between">
                  <div className="h-full flex-1 bg-black/45" />
                  <div className="aspect-[9/16] h-full shrink-0" />
                  <div className="h-full flex-1 bg-black/45" />
                </div>
              )}
              <div className="relative aspect-[9/16] h-[88%] rounded-[4px] border border-white/65 shadow-[0_0_0_1px_rgba(15,23,42,0.35)]">
                <span className="absolute top-1.5 left-1.5 rounded bg-[var(--surface-scrim-dark)] px-1.5 py-0.5 text-[10px] font-medium text-white">
                  9:16 {exportOptions.verticalStyle === "blur" ? "Blur" : "Crop"}
                </span>
              </div>
            </div>
          )}

          {(isFacecamSplit || isFacecamCircle) && primarySrc && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/65">
              <div
                ref={verticalFrameRef}
                className="pointer-events-auto relative aspect-[9/16] h-[92%] overflow-hidden rounded-[6px] border border-white/70 bg-black shadow-xl"
              >
                {isFacecamSplit ? (
                  <div className="flex h-full w-full flex-col">
                    <div
                      className="relative w-full overflow-hidden border-b border-white/30 bg-slate-950"
                      style={{ height: `${(facecamLayout.splitTopRatio * 100).toFixed(1)}%` }}
                    >
                      <video
                        ref={facecamVideoRef}
                        src={primarySrc}
                        muted
                        playsInline
                        preload="metadata"
                        style={{
                          position: "absolute",
                          width: `${100 / Math.max(0.05, facecamLayout.sourceCrop.w)}%`,
                          height: `${100 / Math.max(0.05, facecamLayout.sourceCrop.h)}%`,
                          left: `${-(facecamLayout.sourceCrop.x / Math.max(0.05, facecamLayout.sourceCrop.w)) * 100}%`,
                          top: `${-(facecamLayout.sourceCrop.y / Math.max(0.05, facecamLayout.sourceCrop.h)) * 100}%`,
                          maxWidth: "none",
                          objectFit: "fill",
                          filter: activeColorFilter === "none" ? undefined : activeColorFilter,
                        }}
                      />
                    </div>
                    <div className="relative flex-1 overflow-hidden bg-black">
                      <video
                        src={primarySrc}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                        style={{
                          filter: activeColorFilter === "none" ? undefined : activeColorFilter,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <video
                      src={primarySrc}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover"
                      style={{
                        filter: activeColorFilter === "none" ? undefined : activeColorFilter,
                      }}
                    />
                    <div
                      onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
                        if ((e.target as HTMLElement).closest("[data-circle-resize]")) return;
                        e.stopPropagation();
                        setCircleDrag({
                          mode: "move",
                          startX: e.clientX,
                          startY: e.clientY,
                          origCenterX: facecamLayout.circleCenterX,
                          origCenterY: facecamLayout.circleCenterY,
                          origDiameter: facecamLayout.circleDiameterRatio,
                        });
                      }}
                      style={{
                        left: `${facecamLayout.circleCenterX * 100}%`,
                        top: `${facecamLayout.circleCenterY * 100}%`,
                        width: `${facecamLayout.circleDiameterRatio * 100}%`,
                        borderWidth: `${facecamLayout.borderWidthPx}px`,
                        borderColor: facecamLayout.borderColor,
                        transform: "translate(-50%, -50%)",
                      }}
                      className="absolute aspect-square cursor-grab overflow-hidden rounded-full border-solid bg-slate-900 shadow-lg active:cursor-grabbing"
                    >
                      <video
                        ref={facecamVideoRef}
                        src={primarySrc}
                        muted
                        playsInline
                        preload="metadata"
                        style={{
                          position: "absolute",
                          width: `${100 / Math.max(0.05, facecamLayout.sourceCrop.w)}%`,
                          height: `${100 / Math.max(0.05, facecamLayout.sourceCrop.h)}%`,
                          left: `${-(facecamLayout.sourceCrop.x / Math.max(0.05, facecamLayout.sourceCrop.w)) * 100}%`,
                          top: `${-(facecamLayout.sourceCrop.y / Math.max(0.05, facecamLayout.sourceCrop.h)) * 100}%`,
                          maxWidth: "none",
                          objectFit: "fill",
                          filter: activeColorFilter === "none" ? undefined : activeColorFilter,
                        }}
                      />
                      <button
                        type="button"
                        data-circle-resize="true"
                        aria-label="Resize circle facecam"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setCircleDrag({
                            mode: "resize",
                            startX: e.clientX,
                            startY: e.clientY,
                            origCenterX: facecamLayout.circleCenterX,
                            origCenterY: facecamLayout.circleCenterY,
                            origDiameter: facecamLayout.circleDiameterRatio,
                          });
                        }}
                        className="absolute right-1 bottom-1 h-3.5 w-3.5 cursor-nwse-resize rounded-full border-2 border-white bg-[var(--accent-primary)] shadow after:absolute after:-inset-2 after:content-['']"
                      />
                    </div>
                  </>
                )}
                <span className="pointer-events-none absolute top-1.5 left-1.5 rounded bg-[var(--surface-scrim-dark)] px-1.5 py-0.5 text-[10px] font-medium text-white">
                  9:16 {isFacecamSplit ? "Split" : "Circle"}
                </span>
              </div>
            </div>
          )}

          {/* Active Timed Overlays */}
          {activeOverlays.map((item) => {
            const isSelected = item.id === selectedOverlayId;
            if (item.kind === "progress_bar") {
              const progressRatio = totalDurationSec > 0 ? playheadSec / totalDurationSec : 0;
              return (
                <div
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectOverlay?.(item.id);
                  }}
                  style={{ opacity: item.opacity, zIndex: 20 + item.zIndex }}
                  className={`absolute right-0 left-0 cursor-pointer ${
                    item.payload.position === "top" ? "top-0" : "bottom-0"
                  } ${isSelected ? "outline outline-[1.5px] outline-[var(--accent-primary)]" : ""}`}
                >
                  <ProgressBarOverlayRenderer
                    payload={item.payload}
                    progressRatio={progressRatio}
                  />
                </div>
              );
            }

            return (
              <div
                key={item.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectOverlay?.(item.id);
                  onBeginHistoryTransaction?.();
                  setOverlayDrag({
                    overlayId: item.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: item.x,
                    origY: item.y,
                  });
                }}
                style={{
                  left: `${item.x * 100}%`,
                  top: `${item.y * 100}%`,
                  transform: `translate(-50%, -50%) scale(${item.scale})`,
                  opacity: item.opacity,
                  zIndex: 20 + item.zIndex,
                  outline: isSelected ? "1.5px solid var(--accent-primary)" : undefined,
                  outlineOffset: isSelected ? "3px" : undefined,
                }}
                className="absolute cursor-grab rounded-[6px] select-none active:cursor-grabbing"
              >
                {item.kind === "text" ? (
                  <div
                    className="whitespace-pre-wrap rounded-[6px] px-2.5 py-1 leading-tight"
                    style={{
                      fontSize: `${Math.max(12, Math.round(item.payload.fontSize * 0.6))}px`,
                      color: item.payload.color,
                      backgroundColor: item.payload.bgColor || "transparent",
                      textAlign: item.payload.align,
                      fontWeight: item.payload.bold ? 700 : 500,
                      textShadow:
                        !item.payload.bgColor || item.payload.bgColor === "transparent"
                          ? "0 1px 4px rgba(15,23,42,0.75)"
                          : undefined,
                    }}
                  >
                    {item.payload.text || "Text"}
                  </div>
                ) : (
                  <KillfeedBannerRenderer payload={item.payload} />
                )}
              </div>
            );
          })}

          {activeSegment && (
            <div className="font-mono-tabular pointer-events-none absolute top-3 right-3 rounded-[6px] bg-[var(--surface-scrim-dark)] px-2 py-0.5 text-[11px] font-medium text-white">
              Seg {activeIndex + 1}/{segments.length}
              {activeSegment.speed !== 1 ? ` · ${activeSegment.speed}x` : ""}
            </div>
          )}
        </>
      )}

      {pulseIcon && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div className="pulse-pop flex h-14 w-14 items-center justify-center rounded-full border border-white/15 bg-slate-900/75 text-white">
            {pulseIcon === "play" ? (
              <Play className="h-6 w-6 fill-current" />
            ) : (
              <Pause className="h-6 w-6 fill-current" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
