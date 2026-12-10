# Feature Specification: Glint v0.4.1 Cleanup, Space Saver & GIF/WebP Export

**Feature Branch**: `003-v041-cleanup-spacesaver-gif`
**Created**: 2026-12-10
**Status**: Draft

## Summary
Removes the Overlay Track, Text Overlays, and Extensions Panel (`Valorant`/`CS2` Killfeed scanner and Progress Bar) while preserving Vertical 9:16 Facecam (`Split` & `Circle`), Per-Segment Speed/Mute, 1-Click Color Grade, and Smart Collections. Replaces the removed features with two high-utility workflows:
1. **Space Saver / Raw Clip Cleaner:** Audits large raw clips (size, age, export/project reference status) and supports safe Recycle Bin deletion or GPU-accelerated batch compression.
2. **1-Click GIF / WebP Export:** Fast animated GIF (`palettegen`/`paletteuse`) or WebP export for short clips with optional clipboard copy.
