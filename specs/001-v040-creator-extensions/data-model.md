# Data Model: Glint v0.4.0

## 1. Overlay Track Entities (`EditorProject` extension)

### `EditorOverlayItem`
- `id`: `string` (UUID)
- `kind`: `"text" | "killfeed" | "progress_bar"`
- `startSec`: `number` (>= 0, project timeline time)
- `durationSec`: `number` (>= 0.25)
- `zIndex`: `number` (integer >= 0)
- `x`: `number` (normalized `0.0..1.0`, anchor center)
- `y`: `number` (normalized `0.0..1.0`, anchor center)
- `scale`: `number` (`0.25..3.0`, default `1.0`)
- `opacity`: `number` (`0.0..1.0`, default `1.0`)
- `payload`: discriminated union by `kind`:
  - `text`: `{ text: string; fontSize: number; color: string; bgColor?: string; align: "left" | "center" | "right"; bold: boolean }`
  - `killfeed`: `{ game: "valorant" | "cs2"; killer: string; victim: string; weapon: string; headshot: boolean; teamColor: "teal" | "red" | "gold" }`
  - `progress_bar`: `{ style: "solid" | "pill" | "segmented"; heightPx: number (4..24); accentColor: string; trackColor: string; position: "top" | "bottom" }`

## 2. Vertical Facecam Layout (`EditorProject` extension)

### `FacecamLayoutConfig`
- `mode`: `"none" | "split" | "circle"`
- `sourceCrop`: `{ x: number; y: number; w: number; h: number }` (normalized `0.0..1.0` on source 16:9 frame; `w >= 0.05`, `h >= 0.05`)
- `splitTopRatio`: `number` (`0.20..0.50`, default `0.33`)
- `circleDiameterRatio`: `number` (`0.15..0.45`, default `0.26` relative to 9:16 width)
- `circleCenterX`: `number` (`0.10..0.90`, default `0.50`)
- `circleCenterY`: `number` (`0.10..0.90`, default `0.20`)
- `borderWidthPx`: `number` (`0..12`, default `4`)
- `borderColor`: `string` (hex color, default `"#FFFFFF"`)

## 3. Color Grade & Segment Speed

### `ColorGradeConfig`
- `presetId`: `"none" | "crisp_esports" | "warm_cinema" | "neon_pop" | "cool_matte" | "high_contrast"`
- `intensity`: `number` (`0.0..1.0`, default `1.0`)

### `EditorSegment` (existing fields exposed/verified)
- `speed`: `number` (clamped `0.5..2.0`, default `1.0`)
- `masterMuted`: `boolean` (default `false`)

## 4. Kill Detection Result (Transient Scan Output)

### `DetectedKillEvent`
- `id`: `string`
- `timestampSec`: `number` (source clip or timeline time)
- `confidence`: `number` (`0.0..1.0`)
- `game`: `"valorant" | "cs2"`
- `label`: `string` (e.g., `"Kill #1 @ 0:14.2"`)

## 5. Smart Collection Rules (Existing `smart_rules.rs` alignment)

### `SmartRules`
- `match_mode`: `"all" | "any"`
- `conditions`: `Array<{ field: "game" | "tag" | "title" | "favorite" | "duration_sec" | "created_days_ago"; op: "equals" | "not_equals" | "contains" | "includes" | "gt" | "lt" | "gte" | "lte"; value: string | number | boolean }>`
