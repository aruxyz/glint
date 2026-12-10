import { Copy, Trash2, Type, X } from "lucide-react";
import { EditorAdjustTab } from "./EditorAdjustTab";
import { EditorExportTab } from "./EditorExportTab";
import { EditorExtensionsTab } from "./EditorExtensionsTab";
import { EditorSegmentsTab } from "./EditorSegmentsTab";
import type {
  EditorExportOptions,
  EditorOverlayItem,
  EditorSegment,
  EditorWorkspaceTab,
} from "../../lib/types";

interface EditorWorkspacePanelProps {
  activeTab: EditorWorkspaceTab;
  onTabChange: (tab: EditorWorkspaceTab) => void;
  segments: EditorSegment[];
  selectedSegmentIds: string[];
  primarySelectedSegmentId: string | null;
  selectedSegments: EditorSegment[];
  primarySelectedSegment: EditorSegment | null;
  selectedIndex: number;
  localClipTimeSec: number;
  playheadSec?: number;
  totalDurationSec: number;
  streamerBaseUrl: string;
  streamerToken: string;
  isNarrow: boolean;
  isMedium: boolean;
  exportOptions: EditorExportOptions;
  exporting: boolean;
  encoderInfo: {
    hasNvenc: boolean;
    hasAmf?: boolean;
    hasQsv?: boolean;
    hardwareEncoder?: string | null;
  };
  overlays?: EditorOverlayItem[];
  selectedOverlayId?: string | null;
  onSelectOverlay?: (overlayId: string | null) => void;
  onAddOverlays?: (items: EditorOverlayItem[]) => void;
  onUpdateOverlay?: (
    overlayId: string,
    patch: Partial<EditorOverlayItem>,
    options?: { recordHistory?: boolean }
  ) => void;
  onRemoveOverlay?: (overlayId: string) => void;
  onDuplicateOverlay?: (overlayId: string) => void;
  onSelectSegment: (segmentId: string, mode?: "single" | "toggle" | "range") => void;
  onSelectAllSegments: () => void;
  onClearSegmentSelection: () => void;
  onSeekLocalClip: (clipTimeSec: number) => void;
  onUpdateSegment: (
    segmentId: string,
    patch: Partial<EditorSegment>,
    options?: { recordHistory?: boolean }
  ) => void;
  onUpdateSegments: (
    segmentIds: string[],
    patch: Partial<EditorSegment>,
    options?: { recordHistory?: boolean }
  ) => void;
  onBeginTransaction: () => void;
  onCommitTransaction: () => void;
  onMoveSegment: (index: number, delta: -1 | 1) => void;
  onDuplicateSegment: (index: number) => void;
  onRemoveSegment: (segmentId: string) => void;
  onRemoveSelectedSegments: () => void;
  onOpenClipPicker: () => void;
  onChangeExportOptions: (patch: Partial<EditorExportOptions>) => void;
  onExport: () => void;
}

const TABS: ReadonlyArray<{ id: EditorWorkspaceTab; label: string }> = [
  { id: "segments", label: "Segments" },
  { id: "adjust", label: "Adjust" },
  { id: "export", label: "Export" },
  { id: "extensions", label: "Extensions" },
];

const TEXT_COLOR_SWATCHES = [
  "#FFFFFF",
  "#0F172A",
  "#FACC15",
  "#38BDF8",
  "#F87171",
  "#4ADE80",
] as const;

export function EditorWorkspacePanel({
  activeTab,
  onTabChange,
  segments,
  selectedSegmentIds,
  primarySelectedSegmentId,
  selectedSegments,
  primarySelectedSegment,
  selectedIndex,
  localClipTimeSec,
  playheadSec = 0,
  totalDurationSec,
  streamerBaseUrl,
  streamerToken,
  isNarrow,
  isMedium,
  exportOptions,
  exporting,
  encoderInfo,
  overlays = [],
  selectedOverlayId = null,
  onSelectOverlay,
  onAddOverlays,
  onUpdateOverlay,
  onRemoveOverlay,
  onDuplicateOverlay,
  onSelectSegment,
  onSelectAllSegments,
  onClearSegmentSelection,
  onSeekLocalClip,
  onUpdateSegment,
  onUpdateSegments,
  onBeginTransaction,
  onCommitTransaction,
  onMoveSegment,
  onDuplicateSegment,
  onRemoveSegment,
  onRemoveSelectedSegments,
  onOpenClipPicker,
  onChangeExportOptions,
  onExport,
}: EditorWorkspacePanelProps) {
  const widthClass = isNarrow
    ? "w-full min-h-[380px] border-t border-[var(--border-hairline)]"
    : isMedium
      ? "w-[288px] shrink-0 border-l border-[var(--border-hairline)]"
      : "w-[320px] xl:w-[344px] shrink-0 border-l border-[var(--border-hairline)]";

  const selectedOverlay =
    selectedOverlayId
      ? overlays.find((o) => o.id === selectedOverlayId) ?? null
      : null;

  return (
    <aside
      aria-label="Editor workspace panel"
      className={`glass-chrome flex flex-col ${widthClass} ${isNarrow ? "" : "h-full"}`}
    >
      <div
        role="tablist"
        aria-label="Editor sections"
        className="grid grid-cols-4 gap-1 border-b border-[var(--border-hairline)] p-2"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={`nav-item-press h-9 rounded-[8px] text-[12px] ${
                isNarrow ? "min-h-[44px]" : ""
              } ${
                active
                  ? "bg-[var(--surface-control-hover)] font-semibold text-[var(--text-primary)] shadow-[0_1px_3px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]"
                  : "font-medium text-[var(--text-secondary)] hover:bg-slate-900/5 hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {selectedOverlay && selectedOverlay.kind === "text" && onUpdateOverlay ? (
        <div className="glint-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
            <div className="flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                Text Overlay
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectOverlay?.(null)}
              aria-label="Close text overlay inspector"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:bg-slate-900/5 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label
              htmlFor="overlay-text-input"
              className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
            >
              Text
            </label>
            <textarea
              id="overlay-text-input"
              rows={2}
              value={selectedOverlay.payload.text}
              onChange={(e) =>
                onUpdateOverlay(selectedOverlay.id, {
                  payload: { ...selectedOverlay.payload, text: e.target.value },
                })
              }
              className="glint-input w-full resize-none rounded-[8px] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="grid grid-cols-3 gap-1">
              {(["left", "center", "right"] as const).map((align) => (
                <button
                  key={align}
                  type="button"
                  onClick={() =>
                    onUpdateOverlay(selectedOverlay.id, {
                      payload: { ...selectedOverlay.payload, align },
                    })
                  }
                  className={`btn-toggle-pill h-7 rounded-[6px] border px-2 text-[11px] capitalize ${
                    selectedOverlay.payload.align === align
                      ? "border-[var(--accent-primary)] bg-[var(--accent-tint-bg)] font-semibold text-[var(--accent-text)]"
                      : "border-[var(--border-control)] bg-[var(--surface-control)] text-[var(--text-primary)]"
                  }`}
                >
                  {align}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                onUpdateOverlay(selectedOverlay.id, {
                  payload: {
                    ...selectedOverlay.payload,
                    bold: !selectedOverlay.payload.bold,
                  },
                })
              }
              className={`btn-toggle-pill h-7 rounded-[6px] border px-2.5 text-[11px] font-bold ${
                selectedOverlay.payload.bold
                  ? "border-[var(--accent-primary)] bg-[var(--accent-tint-bg)] text-[var(--accent-text)]"
                  : "border-[var(--border-control)] bg-[var(--surface-control)] text-[var(--text-primary)]"
              }`}
            >
              Bold
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[var(--text-secondary)]">Size</span>
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                {selectedOverlay.payload.fontSize}px
              </span>
            </div>
            <input
              type="range"
              min={16}
              max={72}
              step={1}
              aria-label="Text size"
              value={selectedOverlay.payload.fontSize}
              onChange={(e) =>
                onUpdateOverlay(selectedOverlay.id, {
                  payload: {
                    ...selectedOverlay.payload,
                    fontSize: Number(e.target.value),
                  },
                })
              }
              className="mt-1 w-full accent-[var(--accent-primary)]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[var(--text-secondary)]">Opacity</span>
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                {Math.round(selectedOverlay.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              aria-label="Text opacity"
              value={Math.round(selectedOverlay.opacity * 100)}
              onChange={(e) =>
                onUpdateOverlay(selectedOverlay.id, {
                  opacity: Number(e.target.value) / 100,
                })
              }
              className="mt-1 w-full accent-[var(--accent-primary)]"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Color
            </span>
            <div className="flex items-center gap-1.5">
              {TEXT_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Text color ${hex}`}
                  onClick={() =>
                    onUpdateOverlay(selectedOverlay.id, {
                      payload: { ...selectedOverlay.payload, color: hex },
                    })
                  }
                  style={{ backgroundColor: hex }}
                  className={`h-5 w-5 rounded-full border ${
                    selectedOverlay.payload.color.toUpperCase() === hex
                      ? "border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40"
                      : "border-slate-300"
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Bg
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { label: "None", val: "transparent" },
                  { label: "Pill", val: "rgba(15, 23, 42, 0.72)" },
                ] as const
              ).map((bg) => {
                const isPill =
                  Boolean(selectedOverlay.payload.bgColor) &&
                  selectedOverlay.payload.bgColor !== "transparent";
                const active = bg.label === "Pill" ? isPill : !isPill;
                return (
                  <button
                    key={bg.label}
                    type="button"
                    onClick={() =>
                      onUpdateOverlay(selectedOverlay.id, {
                        payload: { ...selectedOverlay.payload, bgColor: bg.val },
                      })
                    }
                    className={`btn-toggle-pill h-7 rounded-[6px] border px-2.5 text-[11px] ${
                      active
                        ? "border-[var(--accent-primary)] bg-[var(--accent-tint-bg)] font-semibold text-[var(--accent-text)]"
                        : "border-[var(--border-control)] bg-[var(--surface-control)] text-[var(--text-primary)]"
                    }`}
                  >
                    {bg.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-auto grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-3">
            <button
              type="button"
              onClick={() => onDuplicateOverlay?.(selectedOverlay.id)}
              className="btn-secondary h-8 text-[11px]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => onRemoveOverlay?.(selectedOverlay.id)}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[8px] border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          </div>
        </div>
      ) : (
      <div key={activeTab} className="tab-enter flex min-h-0 flex-1 flex-col">
        {activeTab === "segments" && (
          <EditorSegmentsTab
            segments={segments}
            selectedSegmentIds={selectedSegmentIds}
            primarySelectedSegmentId={primarySelectedSegmentId}
            streamerBaseUrl={streamerBaseUrl}
            streamerToken={streamerToken}
            isNarrow={isNarrow}
            onSelectSegment={onSelectSegment}
            onSelectAllSegments={onSelectAllSegments}
            onClearSegmentSelection={onClearSegmentSelection}
            onMoveSegment={onMoveSegment}
            onDuplicateSegment={onDuplicateSegment}
            onRemoveSegment={onRemoveSegment}
            onBatchAdjustSelected={() => onTabChange("adjust")}
            onRemoveSelectedSegments={onRemoveSelectedSegments}
            onOpenClipPicker={onOpenClipPicker}
            onUpdateSegment={onUpdateSegment}
            onBeginTransaction={onBeginTransaction}
            onCommitTransaction={onCommitTransaction}
          />
        )}

        {activeTab === "adjust" && (
          <EditorAdjustTab
            segments={segments}
            selectedSegments={selectedSegments}
            primarySelectedSegment={primarySelectedSegment}
            selectedIndex={selectedIndex}
            localClipTimeSec={localClipTimeSec}
            streamerBaseUrl={streamerBaseUrl}
            streamerToken={streamerToken}
            colorGrade={exportOptions.colorGrade}
            onChangeColorGrade={(colorGrade) => onChangeExportOptions({ colorGrade })}
            onSeekLocalClip={onSeekLocalClip}
            onUpdateSegment={onUpdateSegment}
            onUpdateSegments={onUpdateSegments}
            onBeginTransaction={onBeginTransaction}
            onCommitTransaction={onCommitTransaction}
            onSwitchToSegments={() => onTabChange("segments")}
            onClearMultiSelection={onClearSegmentSelection}
          />
        )}

        {activeTab === "export" && (
          <EditorExportTab
            options={exportOptions}
            segments={segments}
            totalDurationSec={totalDurationSec}
            exporting={exporting}
            streamerBaseUrl={streamerBaseUrl}
            streamerToken={streamerToken}
            encoderInfo={encoderInfo}
            onChangeOptions={onChangeExportOptions}
            onExport={onExport}
          />
        )}

        {activeTab === "extensions" && onAddOverlays && onUpdateOverlay && onRemoveOverlay && (
          <EditorExtensionsTab
            segments={segments}
            activeSegment={primarySelectedSegment}
            playheadSec={playheadSec}
            totalDurationSec={totalDurationSec}
            overlays={overlays}
            onAddOverlays={onAddOverlays}
            onUpdateOverlay={onUpdateOverlay}
            onRemoveOverlay={onRemoveOverlay}
          />
        )}
      </div>
      )}
    </aside>
  );
}
