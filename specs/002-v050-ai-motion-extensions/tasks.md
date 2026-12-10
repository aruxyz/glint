---
description: "Task list for Glint v0.5.0 Local AI Captions, Motion & Space Saver"
---

# Tasks: Glint v0.5.0 Local AI Captions, Motion & Space Saver

**Input**: Design documents from `/specs/002-v050-ai-motion-extensions/`
**Prerequisites**: `001-v040-creator-extensions` complete, `plan.md`, `spec.md`

## Phase 1: User Story 1 - Local Auto-Captions (Priority: P1)

- [ ] T001 [P] [US1] Implement on-demand speech model downloader and local STT runner in `src-tauri/src/media/captions.rs`
- [ ] T002 [P] [US1] Register `download_caption_model` and `generate_auto_captions` Tauri commands in `src-tauri/src/commands/mod.rs`
- [ ] T003 [US1] Add Auto-Captions UI, word editor, and `Pop`/`Spotlight`/`Highlighter` presets in `src/components/editor/EditorExtensionsTab.tsx` and `src/components/editor/OverlayRenderers.tsx`

## Phase 2: User Story 2 - Zoom / Pan Keyframe Track & Auto-Zoom (Priority: P2)

- [ ] T004 [P] [US2] Unlock `Zoom / Pan` in `TIMELINE_LAYER_MENU_ITEMS` and add keyframe diamond editor in `src/components/editor/EditorTimeline.tsx`
- [ ] T005 [US2] Implement smooth keyframed `transform` preview in `src/components/editor/EditorPreviewStage.tsx` and `Auto-Zoom on Kills` generator
- [ ] T006 [US2] Implement bounded keyframed `crop`/`scale` FFmpeg filtergraph in `src-tauri/src/exporter/editor.rs`

## Phase 3: User Story 3 - Extended Game & Stream Extensions (Priority: P3)

- [ ] T007 [P] [US3] Add `PUBG` and `Call of Duty` killfeed ROI heuristics in `src-tauri/src/media/kill_scanner.rs` and banner renderers in `src/components/editor/OverlayRenderers.tsx`
- [ ] T008 [P] [US3] Add `HUD Scoreboard Crop` and `Stream Chat Overlay` in `src/components/editor/EditorExtensionsTab.tsx` and `src-tauri/src/exporter/editor.rs`

## Phase 4: User Story 4 - Space Saver / Raw Clip Cleaner (Priority: P4)

- [ ] T009 [P] [US4] Add library storage audit query and Recycle Bin / batch-compress commands in `src-tauri/src/db/repo/clips.rs` and `src-tauri/src/commands/mod.rs`
- [ ] T010 [US4] Build `SpaceSaverModal.tsx` with project-reference warnings in `src/components/library/SpaceSaverModal.tsx`

## Phase 5: Polish & Verification

- [ ] T011 Run `npm run build` and `cargo test` in `src-tauri/` to verify all v0.5.0 features
