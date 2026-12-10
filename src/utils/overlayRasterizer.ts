import type {
  EditorOverlayItem,
  RasterizedOverlayDescriptor,
} from "../lib/types";

const BASE_STAGE_WIDTH = 1920;
const BASE_STAGE_HEIGHT = 1080;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function rasterizeTextOverlay(
  item: Extract<EditorOverlayItem, { kind: "text" }>,
  stageW: number,
  stageH: number
): RasterizedOverlayDescriptor | null {
  const { payload } = item;
  const lines = (payload.text || " ").split("\n");
  const scaleFactor = (stageW / 960) * item.scale;
  const fontSize = Math.max(12, Math.round(payload.fontSize * scaleFactor));
  const lineHeight = Math.round(fontSize * 1.25);
  const padX = Math.round(fontSize * 0.55);
  const padY = Math.round(fontSize * 0.35);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const font = `${payload.bold ? "700" : "500"} ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  ctx.font = font;
  const maxTextW = Math.max(
    40,
    ...lines.map((line) => Math.ceil(ctx.measureText(line || " ").width))
  );
  const boxW = maxTextW + padX * 2;
  const boxH = lines.length * lineHeight + padY * 2;

  canvas.width = boxW;
  canvas.height = boxH;

  ctx.clearRect(0, 0, boxW, boxH);
  ctx.globalAlpha = item.opacity;

  if (payload.bgColor && payload.bgColor !== "transparent") {
    ctx.fillStyle = payload.bgColor;
    drawRoundedRect(ctx, 0, 0, boxW, boxH, Math.round(fontSize * 0.35));
    ctx.fill();
  }

  ctx.font = font;
  ctx.fillStyle = payload.color || "#FFFFFF";
  ctx.textBaseline = "middle";
  ctx.textAlign = payload.align;

  const anchorX =
    payload.align === "left"
      ? padX
      : payload.align === "right"
        ? boxW - padX
        : boxW / 2;

  lines.forEach((line, idx) => {
    const lineY = padY + lineHeight * idx + lineHeight / 2;
    if (!payload.bgColor || payload.bgColor === "transparent") {
      ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.08));
      ctx.strokeStyle = "rgba(15, 23, 42, 0.72)";
      ctx.strokeText(line, anchorX, lineY);
    }
    ctx.fillText(line, anchorX, lineY);
  });

  const dataUrl = canvas.toDataURL("image/png");
  const pngBase64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  const x = Math.round(item.x * stageW - boxW / 2);
  const y = Math.round(item.y * stageH - boxH / 2);

  return {
    id: item.id,
    pngBase64,
    startSec: item.startSec,
    endSec: item.startSec + item.durationSec,
    x,
    y,
    width: boxW,
    height: boxH,
  };
}

function rasterizeKillfeedOverlay(
  item: Extract<EditorOverlayItem, { kind: "killfeed" }>,
  stageW: number,
  stageH: number
): RasterizedOverlayDescriptor | null {
  const { payload } = item;
  const scaleFactor = (stageW / 960) * item.scale;
  const fontSize = Math.round(18 * scaleFactor);
  const padX = Math.round(18 * scaleFactor);
  const boxH = Math.round(44 * scaleFactor);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  ctx.font = font;
  const label = `${payload.killer}  [${payload.weapon}${payload.headshot ? " HS" : ""}]  ${payload.victim}`;
  const textW = Math.ceil(ctx.measureText(label).width);
  const boxW = Math.max(220, textW + padX * 2);

  canvas.width = boxW;
  canvas.height = boxH;
  ctx.clearRect(0, 0, boxW, boxH);
  ctx.globalAlpha = item.opacity;

  const accent =
    payload.teamColor === "red"
      ? "#EF4444"
      : payload.teamColor === "gold"
        ? "#F59E0B"
        : "#14B8A6";

  ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
  drawRoundedRect(ctx, 0, 0, boxW, boxH, Math.round(10 * scaleFactor));
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(2, Math.round(2 * scaleFactor));
  drawRoundedRect(ctx, 1, 1, boxW - 2, boxH - 2, Math.round(10 * scaleFactor));
  ctx.stroke();

  ctx.font = font;
  ctx.fillStyle = "#F8FAFC";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(label, boxW / 2, boxH / 2);

  const dataUrl = canvas.toDataURL("image/png");
  const pngBase64 = dataUrl.replace(/^data:image\/png;base64,/, "");

  return {
    id: item.id,
    pngBase64,
    startSec: item.startSec,
    endSec: item.startSec + item.durationSec,
    x: Math.round(item.x * stageW - boxW / 2),
    y: Math.round(item.y * stageH - boxH / 2),
    width: boxW,
    height: boxH,
  };
}

export async function rasterizeOverlaysForExport(
  overlays: EditorOverlayItem[],
  options?: { width?: number; height?: number }
): Promise<RasterizedOverlayDescriptor[]> {
  if (typeof document === "undefined" || overlays.length === 0) {
    return [];
  }
  const stageW = options?.width ?? BASE_STAGE_WIDTH;
  const stageH = options?.height ?? BASE_STAGE_HEIGHT;
  const sorted = [...overlays].sort((a, b) => a.zIndex - b.zIndex);
  const results: RasterizedOverlayDescriptor[] = [];

  for (const item of sorted) {
    if (item.kind === "text") {
      const desc = rasterizeTextOverlay(item, stageW, stageH);
      if (desc) results.push(desc);
    } else if (item.kind === "killfeed") {
      const desc = rasterizeKillfeedOverlay(item, stageW, stageH);
      if (desc) results.push(desc);
    }
  }
  return results;
}
