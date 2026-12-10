import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { RotateCcw, X } from "lucide-react";
import { DEFAULT_FACECAM_LAYOUT } from "../../lib/editor";
import type { FacecamCropRect, FacecamLayoutMode } from "../../lib/types";

interface FacecamCropModalProps {
  open: boolean;
  mode: FacecamLayoutMode;
  initialCrop: FacecamCropRect;
  previewSrc: string;
  onClose: () => void;
  onApply: (crop: FacecamCropRect) => void;
}

const MIN_CROP_SIZE = 0.08;

export function FacecamCropModal({
  open,
  mode,
  initialCrop,
  previewSrc,
  onClose,
  onApply,
}: FacecamCropModalProps) {
  const [crop, setCrop] = useState<FacecamCropRect>(initialCrop);
  const stageRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<{
    kind: "move" | "resize";
    startX: number;
    startY: number;
    orig: FacecamCropRect;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setCrop(initialCrop);
    }
  }, [initialCrop, open]);

  useEffect(() => {
    if (!dragState) return;
    const onMove = (e: PointerEvent) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dx = (e.clientX - dragState.startX) / rect.width;
      const dy = (e.clientY - dragState.startY) / rect.height;

      if (dragState.kind === "move") {
        const nextX = Math.max(0, Math.min(1 - dragState.orig.w, dragState.orig.x + dx));
        const nextY = Math.max(0, Math.min(1 - dragState.orig.h, dragState.orig.y + dy));
        setCrop({ ...dragState.orig, x: nextX, y: nextY });
      } else if (mode === "circle") {
        // Lock 1:1 visual square on 16:9 frame (h = w * 16/9)
        const maxW = Math.min(1 - dragState.orig.x, (1 - dragState.orig.y) * (9 / 16));
        const rawW = Math.max(MIN_CROP_SIZE, Math.min(maxW, dragState.orig.w + dx));
        const nextH = rawW * (16 / 9);
        setCrop({
          x: dragState.orig.x,
          y: dragState.orig.y,
          w: rawW,
          h: Math.min(1 - dragState.orig.y, nextH),
        });
      } else {
        const nextW = Math.max(MIN_CROP_SIZE, Math.min(1 - dragState.orig.x, dragState.orig.w + dx));
        const nextH = Math.max(MIN_CROP_SIZE, Math.min(1 - dragState.orig.y, dragState.orig.h + dy));
        setCrop({
          x: dragState.orig.x,
          y: dragState.orig.y,
          w: nextW,
          h: nextH,
        });
      }
    };
    const onUp = () => setDragState(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragState, mode]);

  if (!open) return null;

  const setCorner = (corner: "tl" | "tr" | "bl" | "br") => {
    const w = mode === "circle" ? 0.22 : 0.28;
    const h = mode === "circle" ? w * (16 / 9) : 0.32;
    const padX = 0.03;
    const padY = 0.04;
    if (corner === "tl") setCrop({ x: padX, y: padY, w, h });
    if (corner === "tr") setCrop({ x: 1 - w - padX, y: padY, w, h });
    if (corner === "bl") setCrop({ x: padX, y: 1 - h - padY, w, h });
    if (corner === "br") setCrop({ x: 1 - w - padX, y: 1 - h - padY, w, h });
  };

  const resetCrop = () => {
    if (mode === "circle") {
      const w = 0.22;
      setCrop({ x: 0.03, y: 0.57, w, h: w * (16 / 9) });
    } else {
      setCrop({ ...DEFAULT_FACECAM_LAYOUT.sourceCrop });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Adjust Facecam Crop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden rounded-[14px] border border-[var(--border-glass-outer)] bg-[var(--surface-glass-drawer)] shadow-[var(--shadow-glass-float)]"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
              Adjust Facecam Crop
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Drag the box to frame your webcam region{mode === "circle" ? " (1:1 locked)" : ""}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close facecam crop modal"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--text-secondary)] hover:bg-slate-900/[0.06]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <div
            ref={stageRef}
            className="relative aspect-video w-full overflow-hidden rounded-[10px] border border-[var(--border-hairline)] bg-[var(--surface-cinema-frame)] select-none"
          >
            {previewSrc ? (
              <video
                src={previewSrc}
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-contain opacity-90"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[12px] text-slate-400">
                Source 16:9 Frame
              </div>
            )}

            <div className="pointer-events-none absolute inset-0 bg-slate-950/35" />

            <div
              onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
                if ((e.target as HTMLElement).closest("[data-crop-handle]")) return;
                e.stopPropagation();
                setDragState({
                  kind: "move",
                  startX: e.clientX,
                  startY: e.clientY,
                  orig: crop,
                });
              }}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
              }}
              className="absolute cursor-move rounded-[4px] border-2 border-[var(--accent-primary)] bg-white/10 shadow-[0_0_0_9999px_rgba(15,23,42,0.4)]"
            >
              <span className="pointer-events-none absolute top-1 left-1 rounded bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                Facecam
              </span>
              <button
                type="button"
                data-crop-handle="true"
                aria-label="Resize facecam crop"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setDragState({
                    kind: "resize",
                    startX: e.clientX,
                    startY: e.clientY,
                    orig: crop,
                  });
                }}
                className="absolute right-0 bottom-0 h-3.5 w-3.5 translate-x-1/2 translate-y-1/2 cursor-nwse-resize rounded-full border-2 border-white bg-[var(--accent-primary)] shadow after:absolute after:-inset-2 after:content-['']"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                Quick Corner:
              </span>
              {(
                [
                  { id: "tl", label: "Top-L" },
                  { id: "tr", label: "Top-R" },
                  { id: "bl", label: "Bot-L" },
                  { id: "br", label: "Bot-R" },
                ] as const
              ).map((corner) => (
                <button
                  key={corner.id}
                  type="button"
                  onClick={() => setCorner(corner.id)}
                  className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--surface-control)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)]"
                >
                  {corner.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={resetCrop}
              className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--surface-control)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-control-hover)]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border-hairline)] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary h-8 px-3 text-[12px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(crop);
              onClose();
            }}
            className="btn-primary h-8 px-4 text-[12px]"
          >
            Apply Crop
          </button>
        </div>
      </div>
    </div>
  );
}
