# Interface Contracts: Glint v0.4.0

## 1. Tauri IPC Commands (`src-tauri/src/commands/mod.rs`)

### `scan_clip_kills`
- **Input:** `{ clipId: string; filePath: string; game: "valorant" | "cs2"; startSec?: number; endSec?: number }`
- **Events Emitted:** `kill-scan-progress` -> `{ jobId: string; progress: number (0..1); status: "scanning" | "done" | "cancelled" | "error" }`
- **Output:** `{ jobId: string; events: DetectedKillEvent[] }`

### `cancel_kill_scan`
- **Input:** `{ jobId: string }`
- **Output:** `void`

### `start_editor_export` (extended `StartEditorExportRequest`)
- **New/Extended Fields:**
  - `verticalMode`: `"none" | "blur" | "crop" | "facecam_split" | "facecam_circle"`
  - `facecamLayout?: FacecamLayoutConfig`
  - `overlays?: EditorOverlayItem[]` (or pre-rasterized PNG overlay descriptors `{ path: string; startSec: number; endSec: number; x: number; y: number; width: number; height: number }`)
  - `colorGrade?: ColorGradeConfig`

### Smart Collections Commands (existing / verified)
- `create_smart_collection({ name: string; rules: SmartRules })` -> `Collection`
- `update_smart_collection({ id: string; name: string; rules: SmartRules })` -> `Collection`

## 2. Frontend Module Contracts
- `src/types/editor.ts`: `EditorOverlayItem`, `FacecamLayoutConfig`, `ColorGradeConfig`, `DetectedKillEvent`.
- `src/components/editor/EditorTimeline.tsx`: Unlock `Text Overlay` menu item, render `OverlayTrack` row with drag-move, edge-resize, selection, and delete.
- `src/components/editor/EditorExtensionsTab.tsx`: Dedicated tab/panel for `Valorant Killfeed`, `CS2 Killfeed`, and `Progress Bar`.
- `src/components/editor/FacecamCropModal.tsx` (or inline stage selector): Interactive 16:9 webcam crop box for `Split` and `Circle` 9:16 modes.
- `src/components/library/SmartCollectionModal.tsx`: Visual rule builder modal for `SmartRules`.
