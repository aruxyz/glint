# Feature Specification: Glint v0.5.0 Local AI Captions, Motion & Space Saver

**Feature Branch**: `002-v050-ai-motion-extensions`
**Created**: 2026-12-10
**Status**: Draft
**Input**: User description: "Paket v0.5.0: Auto-Captions Lokal (model speech-to-text opsional terpisah), Zoom / Pan Keyframe Track & Auto-Zoom berbasis timestamp kill, tambahan extension game (PUBG, CoD, Stream Chat, HUD Scoreboard crop), serta Space Saver / Raw Clip Cleaner."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Local Auto-Captions with Optional Model Download (Priority: P1)

As a creator, I want to generate word-level animated captions (`Pop`, `Spotlight`, `Highlighter`) locally from my clip's microphone or game audio without uploading anything to the cloud, using an optional model downloaded on demand so the Glint installer stays small.

**Why this priority**: Animated captions are one of the highest-retention elements for short-form gaming clips, and keeping the speech model optional preserves Glint's lean installer and local-first privacy.

**Independent Test**: Can be fully tested by opening the Captions/Extensions panel, downloading the optional local speech model once, generating captions for a 15-second clip with voiceover, editing a word typo, selecting `Pop` animation, and exporting.

**Acceptance Scenarios**:

1. **Given** the speech model is not yet installed, **When** the user clicks `Generate Auto-Captions`, **Then** Glint prompts to download the optional local model once with progress and cancel support.
2. **Given** the local model is installed, **When** the user runs Auto-Captions on a selected audio track, **Then** timed word/phrase caption items appear on the Overlay Track with editable text and preset animation styles.

---

### User Story 2 - Zoom / Pan Keyframe Track & Auto-Zoom (Priority: P2)

As an editor, I want to unlock the `Zoom / Pan` track in the timeline editor to animate smooth camera zoom-ins onto a minimap, killfeed, or crosshair, or trigger 1-click Auto-Zoom around detected kill timestamps.

**Why this priority**: Camera motion elevates static gameplay clips and pairs directly with the kill timestamps produced by v0.4.0's Killfeed Extension.

**Independent Test**: Can be fully tested by unlocking `Zoom / Pan` from `+ Layer`, adding two keyframes (1.0x -> 1.8x at target x/y), previewing the smooth ease-in/out on stage, and exporting.

**Acceptance Scenarios**:

1. **Given** a clip in the timeline editor, **When** the user adds a `Zoom / Pan` track, **Then** they can place keyframes with scale (`1.0x` to `3.0x`), focal point `(x, y)`, and easing curve.
2. **Given** detected kill timestamps or Clip Markers exist, **When** the user clicks `Auto-Zoom on Kills`, **Then** brief zoom-pulse keyframes are generated around each kill timestamp and can be adjusted or deleted individually.

---

### User Story 3 - Extended Game & Stream Extensions Pack (Priority: P3)

As a multi-game creator or streamer, I want additional Extensions (`PUBG Killfeed`, `Call of Duty Killfeed`, `Stream Chat Overlay`, and `HUD Scoreboard Crop`) inside the Extensions Panel.

**Why this priority**: Expands Glint's vertical creator toolkit beyond Valorant and CS2 to other popular shooters and stream VOD clips.

**Independent Test**: Can be fully tested by applying `HUD Scoreboard Crop` to pin a scoreboard region onto a 9:16 layout or importing a local chat log / styled Stream Chat overlay onto the Overlay Track.

**Acceptance Scenarios**:

1. **Given** the Extensions Panel, **When** the user selects `HUD Scoreboard Crop`, **Then** they can select any rectangular HUD region from the 16:9 source frame and pin it at a chosen anchor in 9:16 export.
2. **Given** `PUBG` or `Call of Duty` killfeed extension, **When** the user runs local scan or adds manual kill entries, **Then** game-themed killfeed banners render cleanly on the Overlay Track.

---

### User Story 4 - Space Saver / Raw Clip Cleaner (Priority: P4)

As a gamer with limited SSD space, I want Glint to identify large raw clips that have already been exported or rarely opened and let me batch-compress or safely move them to the Windows Recycle Bin.

**Why this priority**: Solves long-term storage bloat for users who record high-bitrate 60fps clips daily.

**Independent Test**: Can be fully tested by opening Space Saver from Library settings/tools, reviewing ranked large raw clips with potential GB savings, and batch-compressing or recycling a selected test clip.

**Acceptance Scenarios**:

1. **Given** a library with indexed clips, **When** the user opens `Space Saver`, **Then** Glint lists large raw clips (showing size, age, and whether already trimmed/exported) with estimated space savings.
2. **Given** selected clips in Space Saver, **When** the user chooses `Batch Compress` or `Move to Recycle Bin`, **Then** Glint processes safely without bypassing the Recycle Bin and updates the library index.

### Edge Cases

- What happens if the user cancels the optional speech model download mid-way? Partial files are cleaned up and the model remains marked uninstalled.
- What happens if a `Zoom / Pan` keyframe target near the frame edge would reveal black borders? The zoom/pan math clamps viewport bounds to stay inside the source frame.
- What happens if a clip in Space Saver is referenced by an active Editor Project? Space Saver warns the user before recycling/replacing it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support on-demand download and local management of an optional speech-to-text model for Auto-Captions without bundling it into the core installer.
- **FR-002**: System MUST generate word-level timed captions on the Overlay Track with editable text and animation presets (`Pop`, `Spotlight`, `Highlighter`).
- **FR-003**: System MUST unlock the `Zoom / Pan` keyframe track in `EditorTimeline.tsx` supporting scale, focal `(x, y)`, easing, and 1-click `Auto-Zoom` from Clip Markers or kill timestamps.
- **FR-004**: System MUST add `PUBG Killfeed`, `Call of Duty Killfeed`, `Stream Chat Overlay`, and `HUD Scoreboard Crop` to the Extensions Panel.
- **FR-005**: System MUST provide a `Space Saver` tool to detect large raw/exported clips and support safe batch compression or Recycle Bin deletion with project-reference warnings.

### Key Entities

- **CaptionSegment / WordToken**: Word-level timestamped caption data (`word`, `startSec`, `endSec`, `stylePreset`).
- **ZoomKeyframe**: Camera transform keyframe (`id`, `timeSec`, `scale`, `focusX`, `focusY`, `easing`).
- **HudCropOverlay**: Named secondary source crop region pinned onto the output canvas (`sourceCrop`, `targetX`, `targetY`, `scale`).
- **SpaceSaverCandidate**: Library audit entry (`clipId`, `sizeBytes`, `hasExportedDerivative`, `lastOpenedAt`, `estimatedSavingsBytes`).

## Success Criteria *(mandatory)*

- **SC-001**: Core Glint installer size remains unaffected by the optional Auto-Captions model.
- **SC-002**: Auto-Captions transcribes a 30-second clip locally in under 15 seconds on standard desktop hardware.
- **SC-003**: `Zoom / Pan` preview and FFmpeg `zoompan`/`crop` export match frame-for-frame with zero out-of-bounds black bars.
- **SC-004**: Space Saver never permanently deletes files without using the Windows Recycle Bin or explicit user confirmation.
