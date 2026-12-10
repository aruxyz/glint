# Research & Technical Decisions: Glint v0.4.0

## 1. Generic Overlay Track Rendering (Preview + FFmpeg Export)
- **Decision:** Render overlays in the React preview stage via synchronized HTML/SVG layers positioned in normalized `[0..1]` canvas coordinates, and render them in FFmpeg export via a hybrid pipeline: `drawtext` / `drawbox` for simple Progress Bars and basic text, and pre-rasterized transparent PNGs (via `resvg` / `tiny-skia` or Canvas-exported PNG temp files) composited with FFmpeg `overlay=x:y:enable='between(t,start,end)'` for stylized Killfeed banners and rich text.
- **Rationale:** Pure FFmpeg `drawtext` cannot render complex multi-element killfeed cards (weapon SVG icons, diagonal badges, rounded pills) identically to the React preview. Pre-rasterizing complex overlays to PNGs per item guarantees pixel-identical stage-to-export parity while keeping FFmpeg filtergraphs simple and deterministic.
- **Alternatives Considered:** Pure `drawtext` (rejected: cannot render icons or styled killfeed cards); headless browser frame capture (rejected: too slow and heavy for Tauri/Windows).

## 2. Vertical 9:16 Facecam Layout (`Split` & `Circle`)
- **Decision:** Extend `EditorVerticalMode` with `FacecamSplit` and `FacecamCircle`, backed by a `FacecamConfig` (`crop_x`, `crop_y`, `crop_w`, `crop_h` normalized to source `16:9` frame, plus `split_ratio` default `0.33` or `circle_size`, `circle_x`, `circle_y`, `border_color`).
- **Rationale:** FFmpeg filtergraphs can compose both layouts cleanly in a single pass:
  - `Split`: `split=2[main][cam]; [cam]crop=...,scale=1080:634:force_original_aspect_ratio=increase,crop=1080:634[top]; [main]scale=1080:1286:force_original_aspect_ratio=increase,crop=1080:1286[bot]; [top][bot]vstack=inputs=2`.
  - `Circle`: crop webcam, scale to `D x D`, apply alpha circular mask (`geq` or pre-generated radial alpha mask PNG with `alphamerge`), and `overlay` onto the 9:16 gameplay stream.
- **Alternatives Considered:** Separate two-pass export (rejected: doubles encode time).

## 3. Local Killfeed Auto-Detection (`Valorant` & `CS2`)
- **Decision:** Run FFmpeg frame sampling (`fps=2` or `fps=3` cropped strictly to the top-right HUD ROI `x=0.65*W..W, y=0..0.35*H`) piped as raw RGB/RGBA frames into a Rust worker thread. Detect candidate kill events using fast pixel/color-band + clean-room icon/edge signature heuristics and deduplicate consecutive frames within a cooldown window (`1.5s`).
- **Rationale:** Cropping to the top-right ROI at 2-3 fps reduces pixel volume by >95%, allowing a 30-second 1080p60 clip to scan in ~3-8 seconds on CPU without GPU contention or external OCR binaries. Runs at `BELOW_NORMAL_PRIORITY_CLASS` and respects cancellation tokens.
- **Alternatives Considered:** Bundling Tesseract OCR or ONNX/YOLO models (rejected: bloats installer size and violates Constitution's lean-installer constraint).

## 4. Per-Segment Speed (`0.5x`-`2.0x`) & Mute
- **Decision:** Expose existing `speed` and `master_muted` fields on `EditorSegment` in `EditorSegmentsTab.tsx` and `EditorTimeline.tsx` (scaling segment timeline width by `raw_dur / speed`), and verify `atempo` chaining + `setpts=PTS/{speed}` in `src-tauri/src/exporter/editor.rs`.
- **Rationale:** `PreparedEditorSegment` already models `speed` and `master_muted`; wiring UI controls and verifying edge cases (`0.5x` and `2.0x` bounds, overlay timeline anchor stability) delivers high value with minimal backend churn.

## 5. 1-Click Color Grade Presets
- **Decision:** Define a curated set of 6-8 Color Grade presets (e.g., `Clean`, `Crisp Esports`, `Warm Cinema`, `Neon Pop`, `Cool Matte`, `High Contrast`) mapped to deterministic CSS filter approximations in `EditorPreviewStage.tsx` and matching FFmpeg `eq` + `colorbalance` + `unsharp` filter chains in `editor.rs`.
- **Rationale:** Keeps preview 60fps in WebView2 and avoids shipping large `.cube` LUT files while delivering instant 1-click visual polish.

## 6. Smart Collections Builder UI
- **Decision:** Build a `SmartCollectionModal.tsx` rule builder in `src/components/library/` wired directly to existing `smart_rules.rs` (`SmartRules`, `SmartMatch`, `SmartField`, `SmartOp`, `SmartRuleCondition`) and `collections` Tauri commands.
- **Rationale:** Backend SQL generation and validation already exist in `src-tauri/src/db/smart_rules.rs`; only the visual builder and collection create/edit trigger in the sidebar are missing.
