import type {
  EditorKillfeedOverlayPayload,
  EditorProgressBarOverlayPayload,
} from "../../lib/types";

export function KillfeedBannerRenderer({
  payload,
}: {
  payload: EditorKillfeedOverlayPayload;
}) {
  const accentColor =
    payload.teamColor === "red"
      ? "#EF4444"
      : payload.teamColor === "gold"
        ? "#F59E0B"
        : "#14B8A6";

  const borderTint =
    payload.teamColor === "red"
      ? "rgba(239, 68, 68, 0.55)"
      : payload.teamColor === "gold"
        ? "rgba(245, 158, 11, 0.55)"
        : "rgba(20, 184, 166, 0.55)";

  return (
    <div
      className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-md select-none"
      style={{
        background: "rgba(15, 23, 42, 0.86)",
        border: `1.5px solid ${borderTint}`,
      }}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: accentColor }}
      />
      <span className="truncate max-w-[96px]">{payload.killer}</span>
      <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-200">
        {payload.weapon}
        {payload.headshot && (
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            aria-label="Headshot"
            className="text-amber-400"
          >
            <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M8 1.5V4.2M8 11.8V14.5M1.5 8H4.2M11.8 8H14.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        )}
      </span>
      <span className="truncate max-w-[96px] text-slate-300">{payload.victim}</span>
    </div>
  );
}

export function ProgressBarOverlayRenderer({
  payload,
  progressRatio,
}: {
  payload: EditorProgressBarOverlayPayload;
  progressRatio: number;
}) {
  const clamped = Math.max(0, Math.min(1, progressRatio));
  const pct = `${(clamped * 100).toFixed(2)}%`;

  if (payload.style === "segmented") {
    const segments = 5;
    return (
      <div
        className="flex w-full items-center gap-1 px-2"
        style={{ height: payload.heightPx }}
      >
        {Array.from({ length: segments }).map((_, idx) => {
          const segStart = idx / segments;
          const segEnd = (idx + 1) / segments;
          const localFill = Math.max(
            0,
            Math.min(1, (clamped - segStart) / (segEnd - segStart))
          );
          return (
            <div
              key={idx}
              className="relative h-full flex-1 overflow-hidden rounded-full"
              style={{ backgroundColor: payload.trackColor }}
            >
              <div
                className="h-full rounded-full transition-[width] duration-75"
                style={{
                  width: `${(localFill * 100).toFixed(1)}%`,
                  backgroundColor: payload.accentColor,
                }}
              />
            </div>
          );
        })}
      </div>
    );
  }

  const isPill = payload.style === "pill";
  return (
    <div
      className={isPill ? "w-full px-3" : "w-full"}
      style={{ height: payload.heightPx }}
    >
      <div
        className={`relative h-full w-full overflow-hidden ${isPill ? "rounded-full" : ""}`}
        style={{ backgroundColor: payload.trackColor }}
      >
        <div
          className={`h-full ${isPill ? "rounded-full" : ""}`}
          style={{
            width: pct,
            backgroundColor: payload.accentColor,
          }}
        />
      </div>
    </div>
  );
}
