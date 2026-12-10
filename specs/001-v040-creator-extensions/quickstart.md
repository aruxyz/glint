# Quickstart Validation Guide: Glint v0.4.0

## Prerequisites
- Node.js / npm dependencies installed (`npm install`)
- Rust toolchain + FFmpeg available in `src-tauri/`
- At least one 16:9 gameplay clip (ideally Valorant or CS2) indexed in Glint

## Verification Steps

1. **Typecheck & Build Gate**
   - Run `npm run build` from repo root -> expects exit code `0` (`tsc --noEmit && vite build`).
   - Run `cargo test` in `src-tauri/` -> expects all unit tests passing.

2. **Overlay Track & Text Overlay (US1)**
   - Open a clip in Editor -> click `+ Layer` -> `Text Overlay` -> edit text and drag duration handles -> play stage preview -> export clip -> verify text timing and position match preview.

3. **Vertical Facecam Layout (US2)**
   - Switch aspect/vertical mode to `9:16 Split Facecam` -> adjust webcam crop box -> verify top 33% facecam + bottom 67% gameplay -> switch to `9:16 Circle Facecam` -> drag circle -> export and verify clean circular mask.

4. **Extensions Panel v1: Killfeed & Progress Bar (US3)**
   - Open `Extensions` tab -> select `Valorant Killfeed` -> click `Find Kills` -> verify progress bar and cancellation work -> click `Add Kills to Timeline` -> enable `Progress Bar` -> export and verify both overlays render cleanly.

5. **Per-Segment Speed, Mute & Color Grade (US4)**
   - Split clip -> set segment 1 speed to `0.5x` and `Mute` -> select `Crisp Esports` in Adjust tab -> verify audio sync and color tone in preview and export.

6. **Smart Collections Builder (US5)**
   - Click `+ Smart Collection` in Library sidebar -> add `Game equals Valorant` AND `Duration < 30s` -> save -> verify matching clips populate dynamically.
