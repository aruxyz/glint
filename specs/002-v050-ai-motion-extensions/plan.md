# Implementation Plan: Glint v0.5.0 Local AI Captions, Motion & Space Saver

**Branch**: `002-v050-ai-motion-extensions` | **Date**: 2026-12-10 | **Spec**: [spec.md](file:///C:/Users/bebas/Documents/project/KERJAAN/ISENG/glint/specs/002-v050-ai-motion-extensions/spec.md)

## Summary

Glint v0.5.0 builds directly on v0.4.0's Overlay Track and Extensions Panel to deliver: (1) local on-demand Auto-Captions (via a separate downloadable Whisper-compatible local model stored in AppData), (2) an unlocked `Zoom / Pan` keyframe track with `Auto-Zoom on Kills`, (3) additional game/stream extensions (`PUBG`, `CoD`, `Stream Chat`, `HUD Scoreboard Crop`), and (4) a `Space Saver` raw clip cleaner.

## Technical Context

**Language/Version**: TypeScript 5.8 + React 19, Rust (Tauri v2)
**Prerequisites**: `001-v040-creator-extensions` Overlay Track & Extensions Panel
**Key Additions**:
- Local STT runner (`whisper-rs` or sidecar `whisper-cli` downloaded on demand to `%LOCALAPPDATA%/Glint/models/`)
- Smooth keyframed `crop`/`scale` expression builder in `src-tauri/src/exporter/editor.rs` + CSS `transform` preview in `EditorPreviewStage.tsx`
- Windows Recycle Bin integration (`trash` crate or existing Shell API in `src-tauri/src/win/`) for Space Saver

## Constitution Check

- **I. Local-First & Zero-Account Privacy**: PASS. STT runs 100% locally; model download is opt-in and one-time.
- **II. MIT Clean-Room Licensing**: PASS. All extension renderers and UI remain MIT clean-room.
- **III. Zero-Stutter Game Mode**: PASS. STT and Space Saver batch compression run at below-normal priority and yield to fullscreen games.
- **IV. Hardware-First Media Pipeline**: PASS. Space Saver batch compression uses detected GPU encoder (`NVENC`/`AMF`/`QSV`) with `libx264` fallback.
- **V. Light, Minimal, Low-Density UI**: PASS. Captions/Extensions stay inside the Extensions tab; Space Saver lives in a dedicated Library drawer/modal.

## Planned Architecture

```text
src/components/editor/
├── EditorTimeline.tsx          # Unlock Zoom / Pan keyframe track
├── EditorPreviewStage.tsx      # Real-time CSS transform zoom/pan + animated word captions
└── EditorExtensionsTab.tsx     # Add Auto-Captions, PUBG/CoD Killfeed, Stream Chat, HUD Crop

src/components/library/
└── SpaceSaverModal.tsx         # Large/exported clip audit + batch compress / Recycle Bin

src-tauri/src/
├── media/captions.rs           # On-demand model manager + local STT transcription
├── media/kill_scanner.rs       # Extend ROI presets for PUBG & CoD
└── exporter/editor.rs          # Keyframed zoom/pan expressions + HUD crop compositing
```
