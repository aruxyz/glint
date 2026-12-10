# Implementation Plan: Glint v0.4.0 Creator Vertical & Extensions Suite

**Branch**: `001-v040-creator-extensions` | **Date**: 2026-12-10 | **Spec**: [spec.md](file:///C:/Users/bebas/Documents/project/KERJAAN/ISENG/glint/specs/001-v040-creator-extensions/spec.md)
**Input**: Feature specification from `/specs/001-v040-creator-extensions/spec.md`

## Summary

Glint v0.4.0 turns the existing multi-segment timeline editor into a creator-ready vertical & extensions workspace while keeping 100% local execution and MIT clean-room code. It introduces: (1) a generic timed Overlay Track supporting Text Overlays, Killfeed Banners, and Progress Bars with stage-to-FFmpeg parity; (2) 9:16 Vertical Facecam layouts (`Split` and `Circle`) with interactive webcam crop; (3) an Extensions Panel v1 with local Valorant & CS2 killfeed detection and Progress Bar; (4) exposed Per-Segment Speed (`0.5x`-`2.0x`), Mute, and 1-Click Color Grade presets; and (5) a Smart Collections Builder UI over the existing `smart_rules.rs` engine.

## Technical Context

**Language/Version**: TypeScript 5.8 + React 19 (Frontend), Rust (Edition 2021, Tauri v2 Backend)
**Primary Dependencies**: Tauri v2, Tailwind CSS v4, Lucide React, SQLite (rusqlite + FTS5), FFmpeg/FFprobe CLI
**Storage**: SQLite local database (`editor_projects`, `collections`, `clip_markers`) + JSON project serialization
**Testing**: `tsc --noEmit && vite build` (frontend), `cargo test` (Rust unit/filtergraph tests)
**Target Platform**: Windows 10/11 Desktop (`x64`)
**Project Type**: Desktop application (Tauri v2 + React/Vite)
**Performance Goals**: 30s 1080p60 kill scan < 15s; 60fps stage preview; zero game stutter (`BELOW_NORMAL_PRIORITY_CLASS`)
**Constraints**: 100% local-first (no cloud/accounts), MIT clean-room code only, lean installer size (no bundled ML models/OCR binaries), light minimal UI
**Scale/Scope**: 5 prioritized user stories across Editor (`src/components/editor/`), Library (`src/components/library/`), and Rust Exporter/Scanner (`src-tauri/src/exporter/`, `src-tauri/src/media/`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Local-First & Zero-Account Privacy**: PASS. Killfeed scanning, facecam cropping, color grading, and overlays run 100% locally via Rust + FFmpeg.
- **II. MIT Clean-Room Licensing**: PASS. All UI, killfeed SVG/banner assets, and Rust ROI heuristics are written clean-room for Glint under MIT.
- **III. Zero-Stutter Game Mode & Low-RAM Discipline**: PASS. `scan_clip_kills` runs on background worker threads with cancellation and yields to active fullscreen games.
- **IV. Hardware-First Media Pipeline with Safe Fallbacks**: PASS. FFmpeg export filtergraphs keep `h264_nvenc`/`h264_amf`/`h264_qsv` hardware encoding with `libx264` fallback and deterministic preview parity.
- **V. Light, Minimal, Low-Density UI**: PASS. Extensions live inside a dedicated `Extensions` tab/drawer; Smart Collections use a clean modal; primary toolbar remains uncluttered.

## Project Structure

### Documentation (this feature)

```text
specs/001-v040-creator-extensions/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── v040-ipc-contract.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── types/
│   └── editor.ts                     # OverlayItem, FacecamLayoutConfig, ColorGradeConfig, DetectedKillEvent
├── components/
│   ├── editor/
│   │   ├── EditorTimeline.tsx        # Unlock Text Overlay + generic Overlay Track rendering & drag/resize
│   │   ├── EditorPreviewStage.tsx    # Real-time HTML/SVG overlay, facecam split/circle, & color grade preview
│   │   ├── EditorExtensionsTab.tsx   # NEW: Extensions Panel v1 (Valorant/CS2 Killfeed, Progress Bar)
│   │   ├── FacecamCropModal.tsx      # NEW: Interactive 16:9 webcam crop selector
│   │   ├── EditorSegmentsTab.tsx     # Expose per-segment speed (0.5x-2x) & mute controls
│   │   ├── EditorAdjustTab.tsx       # Add 1-click Color Grade presets + intensity slider
│   │   └── EditorExportTab.tsx       # Add Facecam Split / Circle vertical export options
│   └── library/
│       └── SmartCollectionModal.tsx  # NEW: Visual rule builder for SmartRules

src-tauri/src/
├── models.rs                         # Extend StartEditorExportRequest & EditorProject payload structs
├── commands/mod.rs                   # Add scan_clip_kills, cancel_kill_scan; wire smart collection commands
├── media/
│   ├── mod.rs
│   └── kill_scanner.rs               # NEW: Local ROI frame sampler & Valorant/CS2 kill heuristic scanner
├── exporter/
│   ├── editor.rs                     # Extend filtergraphs: overlays, facecam split/circle, color grade, speed/mute
│   └── args.rs                       # Helper filter builders for color grade & progress bar
└── db/
    └── smart_rules.rs                # Existing engine (verify UI alignment & edge cases)
```

## Complexity Tracking

No Constitution violations. All design choices stay within Glint's existing Tauri + React + FFmpeg architecture.
