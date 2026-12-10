---
description: "Task list for Glint v0.4.0 Creator Vertical & Extensions Suite"
---

# Tasks: Glint v0.4.0 Creator Vertical & Extensions Suite

**Input**: Design documents from `/specs/001-v040-creator-extensions/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/v040-ipc-contract.md

**Organization**: Tasks are grouped by user story so each story can be implemented and tested independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1..US5)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Shared TypeScript and Rust type definitions for v0.4.0 editor extensions, facecam layouts, and color grading.

- [ ] T001 [P] Add `EditorOverlayItem`, `FacecamLayoutConfig`, `ColorGradeConfig`, and `DetectedKillEvent` types (per [data-model.md](file:///C:/Users/bebas/Documents/project/KERJAAN/ISENG/glint/specs/001-v040-creator-extensions/data-model.md)) in `src/types/editor.ts`
- [ ] T002 [P] Extend `StartEditorExportRequest` and editor serialization structs in `src-tauri/src/models.rs` to include `overlays`, `facecam_layout`, and `color_grade`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core Overlay Track persistence and generic FFmpeg overlay compositing pipeline needed by US1 and US3.

- [ ] T003 Extend editor project state save/load in `src-tauri/src/db/repo/editor_projects.rs` to persist `EditorOverlayItem` list, `FacecamLayoutConfig`, and `ColorGradeConfig`
- [ ] T004 Implement generic PNG/overlay compositing filtergraph builder (`overlay=x:y:enable='between(t,start,end)'`) in `src-tauri/src/exporter/editor.rs`
- [ ] T005 Add overlay rasterization helper (HTML/SVG/Canvas to transparent PNG temp asset for export) in `src/utils/overlayRasterizer.ts`

**Checkpoint**: Foundation ready. User stories can proceed in priority order or in parallel.

---

## Phase 3: User Story 1 - Timed Overlay Track & Text Overlays (Priority: P1) 🎯 MVP

**Goal**: Unlock the generic Overlay Track in the timeline editor and support creating, editing, previewing, and exporting timed Text Overlays.

**Independent Test**: Add a Text Overlay in Timeline Editor, adjust start/end/position/text, verify stage preview matches exported MP4.

- [ ] T006 [US1] Unlock `Text Overlay` in `TIMELINE_LAYER_MENU_ITEMS` and add generic Overlay Track row with drag-move, edge-resize, selection, and delete in `src/components/editor/EditorTimeline.tsx` (referencing `EditorOverlayItem.startSec`, `EditorOverlayItem.durationSec` in `data-model.md`)
- [ ] T007 [US1] Render active `text` overlays in normalized `[0..1]` canvas coordinates with drag-to-reposition on stage in `src/components/editor/EditorPreviewStage.tsx` (referencing `EditorOverlayItem.x`, `EditorOverlayItem.y`, `EditorOverlayItem.scale` in `data-model.md`)
- [ ] T008 [US1] Add Text Overlay inspector controls (text, fontSize, color, bgColor, align, bold) in `src/components/editor/EditorWorkspacePanel.tsx`
- [ ] T009 [US1] Wire rasterized text overlay descriptors into `start_editor_export` in `src/components/editor/EditorExportTab.tsx` and verify `cargo test` in `src-tauri/src/exporter/editor.rs`

**Checkpoint**: User Story 1 is independently testable as a complete MVP.

---

## Phase 4: User Story 2 - Vertical Facecam Layout (9:16 Split & Circle) (Priority: P2)

**Goal**: Enable 9:16 Vertical Facecam layouts (`Split` and `Circle`) with an interactive 16:9 source webcam crop selector.

**Independent Test**: Switch clip to `9:16 Split Facecam` or `Circle Facecam`, frame webcam crop, preview, and export.

- [ ] T010 [P] [US2] Create interactive 16:9 webcam crop selector modal in `src/components/editor/FacecamCropModal.tsx` (referencing `FacecamLayoutConfig.sourceCrop`, `FacecamLayoutConfig.splitTopRatio`, `FacecamLayoutConfig.circleDiameterRatio` in `data-model.md`)
- [ ] T011 [US2] Add `Split Facecam` and `Circle Facecam` vertical mode rendering in `src/components/editor/EditorPreviewStage.tsx`
- [ ] T012 [US2] Add `FacecamSplit` and `FacecamCircle` modes to `EditorVerticalMode` and FFmpeg filtergraph (`crop`/`scale`/`vstack` and circular alpha mask `overlay`) in `src-tauri/src/exporter/editor.rs`
- [ ] T013 [US2] Expose `Split Facecam` and `Circle Facecam` presets and crop trigger in `src/components/editor/EditorExportTab.tsx`

**Checkpoint**: User Story 2 is independently functional and testable.

---

## Phase 5: User Story 3 - Extensions Panel v1: Killfeed & Progress Bar (Priority: P3)

**Goal**: Provide an Extensions Panel with local Valorant & CS2 kill detection (`Find Kills`), Killfeed Overlay insertion, Clip Marker sync, and Progress Bar overlay.

**Independent Test**: Open Extensions tab on a Valorant/CS2 clip, run `Find Kills`, add killfeed banners + Progress Bar, and export.

- [ ] T014 [P] [US3] Implement local top-right HUD ROI frame sampler and Valorant/CS2 kill heuristic scanner with cancel support in `src-tauri/src/media/kill_scanner.rs`
- [ ] T015 [US3] Register `scan_clip_kills` and `cancel_kill_scan` Tauri commands and `kill-scan-progress` event in `src-tauri/src/commands/mod.rs` and `src-tauri/src/lib.rs`
- [ ] T016 [P] [US3] Create clean-room MIT SVG/banner renderer for Valorant & CS2 killfeed cards and Progress Bar in `src/components/editor/OverlayRenderers.tsx`
- [ ] T017 [US3] Create Extensions Panel UI (`Valorant Killfeed`, `CS2 Killfeed`, `Progress Bar`, `Find Kills` progress/review list, `Add Kills to Timeline` + optional Clip Marker sync) in `src/components/editor/EditorExtensionsTab.tsx`
- [ ] T018 [US3] Render `killfeed` and `progress_bar` overlay items in `src/components/editor/EditorPreviewStage.tsx` and `src/components/editor/EditorTimeline.tsx`

**Checkpoint**: User Story 3 is independently functional and testable.

---

## Phase 6: User Story 4 - Per-Segment Speed, Mute & 1-Click Color Grade (Priority: P4)

**Goal**: Expose per-segment speed (`0.5x`-`2.0x`) & mute controls, and add 1-click Color Grade presets with stage-to-export parity.

**Independent Test**: Set segment 1 to `0.5x` + Mute, apply `Crisp Esports` Color Grade, verify preview and export sync.

- [ ] T019 [P] [US4] Expose per-segment speed (`0.5x` to `2.0x`) and `Mute` toggle in `src/components/editor/EditorSegmentsTab.tsx` and scale segment timeline width by `raw_dur / speed` in `src/components/editor/EditorTimeline.tsx` (referencing `EditorSegment.speed` in `data-model.md`)
- [ ] T020 [P] [US4] Add 1-click Color Grade presets (`Crisp Esports`, `Warm Cinema`, `Neon Pop`, `Cool Matte`, `High Contrast`) and intensity slider in `src/components/editor/EditorAdjustTab.tsx` (referencing `ColorGradeConfig` in `data-model.md`)
- [ ] T021 [US4] Apply matching CSS preview filters in `src/components/editor/EditorPreviewStage.tsx` and FFmpeg `eq`/`colorbalance`/`unsharp` + `atempo` chaining verification in `src-tauri/src/exporter/editor.rs`

**Checkpoint**: User Story 4 is independently functional and testable.

---

## Phase 7: User Story 5 - Smart Collections Builder UI (Priority: P5)

**Goal**: Provide a visual rule builder modal for creating and editing Smart Collections backed by `smart_rules.rs`.

**Independent Test**: Create a Smart Collection with 2 rules in the sidebar, save, and verify dynamic clip filtering.

- [ ] T022 [P] [US5] Create `SmartCollectionModal.tsx` supporting `ALL`/`ANY` match mode and condition rows (`game`, `tag`, `title`, `favorite`, `duration_sec`, `created_days_ago`) in `src/components/library/SmartCollectionModal.tsx` (referencing `SmartRules` in `data-model.md`)
- [ ] T023 [US5] Wire `+ Smart Collection` create/edit actions in Library sidebar (`src/components/library/Sidebar.tsx` or equivalent) to existing `smart_rules.rs` Tauri commands

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T024 Run `npm run build` (`tsc --noEmit && vite build`) and `cargo test` in `src-tauri/` and fix any warnings or regressions
- [ ] T025 Update `docs/roadmap.md` and `website/src/components/ChangelogPage.tsx` draft notes after implementation verification
- [ ] T026 Verify all scenarios in [quickstart.md](file:///C:/Users/bebas/Documents/project/KERJAAN/ISENG/glint/specs/001-v040-creator-extensions/quickstart.md) against light-theme, low-density UI standards

---

## Dependencies & Execution Order

- **Phase 1 & Phase 2** block US1 and US3.
- **US1 (P1)** is the MVP and unlocks the Overlay Track used by **US3 (P3)**.
- **US2 (P2)**, **US4 (P4)**, and **US5 (P5)** can run in parallel once Phase 1/2 types are in place.
