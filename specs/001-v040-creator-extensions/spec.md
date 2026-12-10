# Feature Specification: Glint v0.4.0 Creator Vertical & Extensions Suite

**Feature Branch**: `001-v040-creator-extensions`
**Created**: 2026-12-10
**Status**: Draft
**Input**: User description: "Paket v0.4.0: Overlay Track generik + Text Overlay, Vertical Facecam Layout 9:16, Extensions Panel v1 (Valorant & CS2 Killfeed dengan local auto-detect kills + Progress Bar), 1-Click Color Grade, Per-Segment Speed (0.5x-2x) & Mute, dan Smart Collections Builder UI."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Timed Overlay Track & Text Overlays (Priority: P1)

As a game clip creator, I want to add timed text titles, callouts, and channel watermarks onto a dedicated overlay track in the timeline editor so that my clips communicate context without needing an external editor.

**Why this priority**: A generic timed overlay track is the foundational layer required by text overlays, progress bars, and killfeed banners. Delivering it first unlocks all other visual extensions.

**Independent Test**: Can be fully tested by opening any clip in the timeline editor, adding a text overlay item, adjusting its start/end time, position, and style, previewing it on the stage, and exporting to verify the text appears at the exact timestamps.

**Acceptance Scenarios**:

1. **Given** a clip is open in the timeline editor, **When** the user adds a Text Overlay from the layer menu, **Then** a new timed overlay item appears on the overlay track and is visible on the preview stage within its active time range.
2. **Given** a selected text overlay item, **When** the user drags its edges on the timeline or changes its text, font size, color, or screen anchor, **Then** the preview stage updates immediately and the exported video matches the preview.
3. **Given** multiple overlay items exist on the track, **When** their time ranges overlap or sit sequentially, **Then** each item renders in its configured layer order without blocking timeline playback.

---

### User Story 2 - Vertical Facecam Layout (9:16 Split & Circle) (Priority: P2)

As a streamer or content creator, I want to convert a 16:9 gameplay recording into a 9:16 vertical short with a dedicated facecam crop (Split top 33% or Circle overlay) in one workflow so my Shorts, Reels, and TikToks look creator-ready.

**Why this priority**: Vertical 9:16 short-form export is the primary distribution channel for gaming clips, and facecam framing is the top gap after basic center-crop and blur-background modes.

**Independent Test**: Can be fully tested by switching a 16:9 clip with a webcam corner to 9:16 Vertical mode, selecting Split or Circle facecam preset, positioning the facecam crop box on the source frame, previewing, and exporting a 9:16 video.

**Acceptance Scenarios**:

1. **Given** a 16:9 clip in the editor, **When** the user selects a 9:16 vertical layout preset (`Split Facecam` or `Circle Facecam`), **Then** an interactive facecam crop selector lets the user frame their webcam region from the original 16:9 video.
2. **Given** `Split Facecam` is active, **When** the user previews or exports, **Then** the facecam occupies the top portion (33% default, adjustable) and the gameplay fills the bottom portion cleanly without stretching.
3. **Given** `Circle Facecam` is active, **When** the user drags the circle position or adjusts its size/border, **Then** the circular facecam sits cleanly over the 9:16 gameplay frame in both preview and final export.

---

### User Story 3 - Extensions Panel v1: Killfeed & Progress Bar (Priority: P3)

As a Valorant or CS2 player, I want an Extensions panel where I can automatically scan my clip locally for kills, review detected timestamps, and place sharp killfeed banners or a video progress bar onto the timeline so that kills remain readable even in cropped 9:16 videos.

**Why this priority**: Cropping 16:9 clips to 9:16 cuts off the top-right in-game killfeed. Automated local kill detection plus re-rendered killfeed banners and progress bars is Glint's signature differentiator.

**Independent Test**: Can be fully tested by opening a Valorant or CS2 clip, opening the Extensions panel, running local kill detection, verifying detected kill timestamps appear (and optionally create Clip Markers), adding the killfeed banners to the overlay track, and adding a Progress Bar overlay.

**Acceptance Scenarios**:

1. **Given** a Valorant or CS2 clip in the editor, **When** the user opens the Extensions panel and clicks `Find Kills`, **Then** Glint scans the clip locally with a live progress indicator and lists detected kill events with timestamps and confidence/review controls.
2. **Given** a list of detected kills, **When** the user clicks `Add Kills to Timeline`, **Then** timed killfeed overlay banners are placed on the overlay track at each kill timestamp (and optionally synced as Clip Markers).
3. **Given** the user activates the `Progress Bar` extension, **When** they choose bar style, height, and accent color, **Then** a progress bar spanning the project duration renders smoothly in preview and export.

---

### User Story 4 - Per-Segment Speed, Mute & 1-Click Color Grade (Priority: P4)

As an editor, I want to slow down or speed up individual timeline segments (`0.5x` to `2.0x`), mute a specific segment's audio, and apply 1-click color grade presets so my montage pacing and visual tone feel polished in seconds.

**Why this priority**: Per-segment speed/mute and instant color presets dramatically improve montage quality while building directly on the existing segment and adjustment tabs.

**Independent Test**: Can be fully tested by splitting a clip into two segments, setting segment 1 to `0.5x` slow-motion and muted, applying a Color Grade preset (e.g., `Crisp Esports` or `Warm Cinema`), and verifying audio/video sync in both preview and export.

**Acceptance Scenarios**:

1. **Given** a video segment on the timeline, **When** the user changes its speed (`0.5x`, `0.75x`, `1x`, `1.25x`, `1.5x`, `2x`) or toggles Mute, **Then** the segment width on the timeline scales to reflect its new duration and playback speed/audio updates immediately.
2. **Given** the Adjust tab in the editor, **When** the user selects a 1-click Color Grade preset and optionally tweaks intensity, **Then** the preview stage reflects the color tone immediately and the exported video matches.

---

### User Story 5 - Smart Collections Builder UI (Priority: P5)

As a player with hundreds of clips, I want a visual rule builder to create and edit Smart Collections (such as "All Valorant clips from the last 7 days" or "Favorites under 30 seconds") so my library organizes itself automatically.

**Why this priority**: The underlying smart query engine already exists; exposing a clean rule builder UI completes the automated organization loop without heavy backend risk.

**Independent Test**: Can be fully tested by opening the Library sidebar, creating a new Smart Collection with 2 rules (e.g., Game equals Valorant AND Duration < 30s), saving it, and verifying only matching clips appear in that collection.

**Acceptance Scenarios**:

1. **Given** the Library sidebar, **When** the user clicks to create a Smart Collection, **Then** a clean rule builder modal/drawer opens allowing them to pick `Match ALL` or `Match ANY` and add conditions (Game, Tag, Title, Favorite, Duration, Date Range).
2. **Given** a saved Smart Collection, **When** new matching clips are indexed or existing clips are tagged/favorited, **Then** opening the Smart Collection dynamically reflects the updated matching clips.

### Edge Cases

- What happens when a user runs `Find Kills` on a clip that is not Valorant/CS2 or has an obscured/non-standard HUD? The scanner finishes gracefully, reports zero or low-confidence matches without crashing, and lets the user manually add or edit killfeed entries.
- What happens when a user cancels `Find Kills` mid-scan? The background scan terminates cleanly, frees temporary resources, and leaves existing timeline items untouched.
- What happens when a clip has no webcam or the user switches back from 9:16 Vertical to 16:9 Landscape? The facecam crop settings are preserved per project but ignored in 16:9 export so the full frame renders normally.
- What happens when a segment speed is changed near an existing overlay or marker? Overlays on the overlay track stay anchored to project timeline time, while segment-bound duration scales cleanly without leaving gaps or negative timestamps.
- What happens when a Smart Collection has zero matching clips? The collection displays a clear empty state with an action button to edit the rules.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a generic timed Overlay Track in the timeline editor supporting multiple overlay types (Text Overlay, Killfeed Banner, Progress Bar) with start time, duration, screen position/anchor, and layer ordering.
- **FR-002**: Users MUST be able to create, edit, move, resize, duplicate, and delete overlay items directly on the timeline and preview them in real time on the stage.
- **FR-003**: System MUST support 9:16 Vertical Facecam layouts (`Split` and `Circle` presets) with an interactive source facecam crop region selector and configurable layout proportions.
- **FR-004**: System MUST provide an Extensions Panel inside the editor housing modular visual tools (`Valorant Killfeed`, `CS2 Killfeed`, `Progress Bar`) without adding clutter to the primary toolbar.
- **FR-005**: Killfeed Extensions MUST run 100% locally on the user's machine to scan video frames for kill events, display reviewable detected timestamps with cancel support, and allow 1-click insertion onto the overlay track and Clip Markers.
- **FR-006**: System MUST support per-segment playback speed (`0.5x` to `2.0x`) and per-segment audio mute with accurate timeline duration scaling and synchronized audio/video export.
- **FR-007**: System MUST provide 1-click Color Grade presets (with an intensity/tone adjustment) that render identically in stage preview and final export.
- **FR-008**: System MUST provide a Smart Collections Builder UI supporting `ALL`/`ANY` match modes and rule conditions (game, tag, title/filename, favorite status, duration, relative date) backed by persistent storage.
- **FR-009**: All background scans and exports MUST yield to active fullscreen games and remain cancellable without freezing the UI.

### Key Entities

- **OverlayItem**: Represents a timed visual layer on the overlay track (unique ID, type: `text` | `killfeed` | `progress_bar`, start time, duration, normalized x/y position, size/scale, and type-specific payload).
- **FacecamLayout**: Represents vertical 9:16 framing configuration (mode: `none` | `split` | `circle`, source crop rectangle in normalized coordinates, split ratio or circle size/position/border).
- **KillEvent**: Represents a detected or manually added kill moment (timestamp, confidence score, game id, optional weapon/victim/headshot metadata).
- **ColorGradePreset**: Represents a named visual tone preset and adjustable parameters (preset ID, intensity, contrast/saturation/temperature adjustments).
- **SmartCollectionRuleSet**: Represents a saved dynamic collection's filter definition (`match_mode`, list of field/operator/value conditions).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can convert a 16:9 gameplay clip into a 9:16 Split Facecam clip with at least one Text Overlay or Progress Bar and start exporting in under 60 seconds.
- **SC-002**: Local `Find Kills` scanning processes a 30-second 1080p60 clip in under 15 seconds on standard desktop hardware while keeping the UI responsive.
- **SC-003**: Visual appearance of overlays, facecam crops, color grades, and segment speeds in the exported video matches the editor stage preview with zero unexpected cropping or audio/video desync.
- **SC-004**: Users can create and save a multi-condition Smart Collection in under 30 seconds without manually writing query syntax.
- **SC-005**: Adding the Extensions panel and Overlay track introduces zero visible stutter or framerate drop during normal clip playback or fullscreen gaming.

## Assumptions

- Valorant and CS2 Killfeed detection v1 targets standard 16:9 HUD layouts (1080p/1440p) with top-right killfeed positioning; non-standard HUD scales or custom positions can be handled via manual timestamp/entry editing.
- All killfeed icons and assets used for rendering banners are clean-room vector/SVG assets created for Glint under the MIT license.
- Smart Collection backend query evaluation (`smart_rules.rs`) is already present and only requires UI wiring and any minor operator/field alignment.
- Per-segment speed changes preserve audio pitch (`atempo` chaining) or cleanly mute audio when requested.
