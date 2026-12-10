<!--
Sync Impact Report
- Version change: template -> 1.0.0
- Modified principles: Initial ratification from template
- Added sections: Core Principles (I-V), Technical & Licensing Constraints, Development Workflow & Quality Gates, Governance
- Removed sections: None
- Follow-up TODOs: None
-->

# Glint Constitution

## Core Principles

### I. Local-First & Zero-Account Privacy
All clip indexing, playback, timeline editing, frame analysis, and rendering MUST run 100% locally on the user's Windows machine. Glint MUST NOT require user accounts, cloud uploads, remote telemetry, or external SaaS dependencies for core features. Any optional downloadable asset (such as future local speech models) MUST remain opt-in and stored locally.

### II. MIT Clean-Room Licensing
Glint is licensed under the MIT License. Every new feature, extension concept, icon, asset, and library dependency MUST be implemented clean-room or use MIT-compatible dependencies. Copyleft code (such as AGPL-3.0 or GPL) MUST NOT be copied or linked into the application.

### III. Zero-Stutter Game Mode & Low-RAM Discipline
Background indexing, frame scanning, and thumbnail generation MUST yield to active fullscreen games (`BELOW_NORMAL_PRIORITY_CLASS` or deferred queue) and respect the Low-RAM System Tray mode. Heavy processing (such as killfeed frame scanning or FFmpeg export) MUST run asynchronously off the UI thread with cancellable progress reporting.

### IV. Hardware-First Media Pipeline with Safe Fallbacks
Video processing and export MUST prefer hardware GPU encoders (`h264_nvenc`, `h264_amf`, `h264_qsv`) when available and fall back cleanly to CPU `libx264`. Timeline preview and FFmpeg export filtergraphs MUST stay deterministic and consistent: what the user previews on stage (crops, overlays, speed, color grade) MUST match the exported output.

### V. Light, Minimal, Low-Density UI
Glint's interface MUST follow a light theme with minimal copy and low visual density. Specialized tools (such as game-specific Extensions or Smart Collection rule builders) MUST live in dedicated drawers or panels rather than cluttering the primary player or timeline toolbar.

## Technical & Licensing Constraints

- **Platform & Stack:** Windows desktop application built with Tauri v2 (Rust backend in `src-tauri/src/`), React 19 + TypeScript + Vite + Tailwind CSS v4 frontend (`src/`), SQLite + FTS5 (`src-tauri/src/db/`), and bundled/managed FFmpeg/FFprobe (`src-tauri/src/exporter/`).
- **Installer Footprint:** Core installer size MUST remain lean; heavy AI models or large optional packs MUST NOT be bundled directly into the main NSIS/MSI installer.
- **Anti-Cheat Safety:** No DLL injection, game process hooking, or game memory reading (`OpenProcess` / `ReadProcessMemory`) is permitted.

## Development Workflow & Quality Gates

- **Spec-Driven Delivery:** New features follow GitHub Spec Kit (`Constitution -> Specify -> Plan -> Tasks -> Implement`).
- **Verification Gates:** Before marking any implementation complete, `npm run build` (`tsc --noEmit && vite build`) and `cargo test` (in `src-tauri/`) MUST pass without errors, and UI changes MUST be verified against light-theme, low-density standards.
- **Documentation & Copy:** All user-facing copy and documentation MUST avoid em dashes and keep terminology plain and concise.

## Governance

This Constitution supersedes ad-hoc implementation choices for Glint. Amendments require updating this file with a semantic version bump (`MAJOR` for principle removals or incompatible changes, `MINOR` for new principles or expanded constraints, `PATCH` for clarifications) and updating `Last Amended`. Every `plan.md` MUST pass the Constitution Check before implementation begins.

**Version**: 1.0.0 | **Ratified**: 2026-12-10 | **Last Amended**: 2026-12-10
