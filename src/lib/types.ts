export type SourceType =
  | "nvidia"
  | "amd_relive"
  | "obs"
  | "steam"
  | "medal"
  | "ascent"
  | "outplayed"
  | "steelseries"
  | "xbox"
  | "custom";
export type CollectionKind = "manual" | "smart";
export type ExportPreset =
  | "discord_10mb"
  | "discord_25mb"
  | "lossless_trim"
  | "vertical_blur_9_16"
  | "vertical_crop_9_16";
export type AspectMode = "original" | "stretch_16_9";

export interface WatchFolder {
  id: string;
  path: string;
  sourceType: SourceType;
  enabled: boolean;
  lastScannedAt: string | null;
}

export interface GameSummary {
  id: string;
  rawName: string;
  displayName: string;
  clipCount: number;
  totalSizeBytes: number;
}

export interface TagItem {
  id: string;
  name: string;
  color: string | null;
  clipCount: number;
}

export interface AudioTrack {
  id: string;
  clipId: string;
  streamIndex: number;
  trackOrder: number;
  label: string;
  codec: string;
  channels: number;
  sampleRate: number;
  bitrate: number | null;
}

export interface ClipSummary {
  id: string;
  filePath: string;
  fileName: string;
  fileSizeBytes: number;
  sourceType: SourceType;
  gameId: string | null;
  gameName: string;
  recordedAt: string;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  videoCodec: string;
  audioTrackCount: number;
  isFavorite: boolean;
  isPinned: boolean;
  title: string | null;
  thumbUrl: string;
  collectionCount: number;
  tags: string[];
  isMissing: boolean;
}

export interface ClipDetail {
  clip: ClipSummary;
  notes: string | null;
  audioTracks: AudioTrack[];
  collectionIds: string[];
}

export interface CollectionSummary {
  id: string;
  name: string;
  kind: CollectionKind;
  icon: string | null;
  color: string | null;
  smartRules?: unknown | null;
  clipCount: number;
  totalSizeBytes: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  maxStorageGb: number;
  hardlinkBaseDir: string;
  exportOutputDir: string;
  autoCopyExportToClipboard: boolean;
  defaultAutoNext: boolean;
  minimizeToTray: boolean;
}

export interface LibraryStats {
  totalClips: number;
  totalFavorites: number;
  totalSizeBytes: number;
  gamesCount: number;
}

export interface BootstrapState {
  streamerBaseUrl: string;
  streamerToken: string;
  watchFolders: WatchFolder[];
  hasNvenc: boolean;
  hasAmf?: boolean;
  hasQsv?: boolean;
  hardwareEncoder?: string | null;
  ffmpegAvailable: boolean;
  stats: LibraryStats;
  settings: AppSettings;
}

export interface DetectedRecorder {
  id: string;
  label: string;
  sourceType: SourceType;
  found: boolean;
  path: string | null;
  source: "registry" | "default" | "none";
}

export interface DetectNvidiaResult {
  found: boolean;
  path: string | null;
  source: "registry" | "default" | "none";
}

export interface SetClipThumbnailResult {
  clipId: string;
  thumbUrl: string;
}

export interface CaptureFrameSnapshotRequest {
  clipId: string;
  timeSec: number;
  aspectMode?: AspectMode;
  copyToClipboard: boolean;
}

export interface CaptureFrameSnapshotResult {
  outputPath: string;
  fileName: string;
  copiedToClipboard: boolean;
}

export type ClipSortBy = "recorded_desc" | "recorded_asc" | "size_desc" | "duration_desc";

export interface ListClipsQuery {
  gameId?: string | null;
  collectionId?: string | null;
  tagNames?: string[] | null;
  search?: string | null;
  favoritesOnly?: boolean;
  minDurationSec?: number | null;
  maxDurationSec?: number | null;
  sortBy?: ClipSortBy;
  limit?: number;
  offset?: number;
}

export interface ListClipsResult {
  items: ClipSummary[];
  total: number;
  totalSizeBytes: number;
}

export interface AudioTrackMix {
  trackOrder: number;
  streamIndex: number;
  muted: boolean;
  volume: number;
}

export interface StartExportRequest {
  clipId: string;
  preset: ExportPreset;
  startSec: number;
  endSec: number;
  audioMix: AudioTrackMix[];
  copyToClipboard: boolean;
  aspectMode?: AspectMode;
  normalizeAudio?: boolean;
  customPresetId?: string | null;
}

export interface SaveTrimmedClipRequest {
  clipId: string;
  startSec: number;
  endSec: number;
  title?: string | null;
  audioMix: AudioTrackMix[];
  collectionIds?: string[] | null;
  aspectMode?: AspectMode;
  normalizeAudio?: boolean;
}

export interface MergeClipsRequest {
  clipIds: string[];
  outputName?: string | null;
  aspectMode?: AspectMode;
  normalizeAudio?: boolean;
  copyToClipboard: boolean;
  addToLibrary: boolean;
}

export interface HardlinkExportResult {
  folderPath: string;
  linkedCount: number;
  skippedCount: number;
  crossDriveClips: number;
}

export interface StorageCleanupPreview {
  totalSizeBytes: number;
  maxStorageBytes: number;
  reclaimableBytes: number;
  candidates: ClipSummary[];
}

export interface StorageCleanupResult {
  removedCount: number;
  freedBytes: number;
}

export interface ScanProgressPayload {
  scanned: number;
  total: number;
  currentFile: string;
  done: boolean;
}

export interface ClipEventPayload {
  clipId: string;
}

export interface ExportProgressPayload {
  jobId: string;
  percent: number;
  etaSec: number | null;
  speed: string | null;
}

export interface ExportCompletedPayload {
  jobId: string;
  outputPath: string;
  outputSizeBytes: number;
  copiedToClipboard: boolean;
  encoderUsed: string;
}

export interface ExportFailedPayload {
  jobId: string;
  error: string;
}

export interface WaveformResponse {
  peaks: number[];
}

export type DurationFilterPreset = "any" | "under_30" | "30_to_120" | "over_120";

export type NavDestination =
  | { kind: "all" }
  | { kind: "favorites" }
  | { kind: "game"; gameId: string }
  | { kind: "collection"; collectionId: string };

export type EditorSpeed = 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;
export type EditorTransition = "cut" | "crossfade" | "fade";
export type EditorTransitionOut = "cut" | "fade";
export type EditorFraming = "fit" | "fill" | "stretch";
export type EditorExportPreset = "original" | "discord_10mb" | "discord_25mb";
export type EditorVerticalStyle = "blur" | "crop" | "facecam_split" | "facecam_circle";
export type EditorWorkspaceTab = "segments" | "adjust" | "export" | "extensions";

export type EditorOverlayKind = "text" | "killfeed" | "progress_bar";

export interface EditorTextOverlayPayload {
  text: string;
  fontSize: number;
  color: string;
  bgColor?: string;
  align: "left" | "center" | "right";
  bold: boolean;
}

export interface EditorKillfeedOverlayPayload {
  game: "valorant" | "cs2";
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  teamColor: "teal" | "red" | "gold";
}

export interface EditorProgressBarOverlayPayload {
  style: "solid" | "pill" | "segmented";
  heightPx: number;
  accentColor: string;
  trackColor: string;
  position: "top" | "bottom";
}

export type EditorOverlayItem =
  | {
      id: string;
      kind: "text";
      startSec: number;
      durationSec: number;
      zIndex: number;
      x: number;
      y: number;
      scale: number;
      opacity: number;
      payload: EditorTextOverlayPayload;
    }
  | {
      id: string;
      kind: "killfeed";
      startSec: number;
      durationSec: number;
      zIndex: number;
      x: number;
      y: number;
      scale: number;
      opacity: number;
      payload: EditorKillfeedOverlayPayload;
    }
  | {
      id: string;
      kind: "progress_bar";
      startSec: number;
      durationSec: number;
      zIndex: number;
      x: number;
      y: number;
      scale: number;
      opacity: number;
      payload: EditorProgressBarOverlayPayload;
    };

export type FacecamLayoutMode = "none" | "split" | "circle";

export interface FacecamCropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FacecamLayoutConfig {
  mode: FacecamLayoutMode;
  sourceCrop: FacecamCropRect;
  splitTopRatio: number;
  circleDiameterRatio: number;
  circleCenterX: number;
  circleCenterY: number;
  borderWidthPx: number;
  borderColor: string;
}

export type ColorGradePresetId =
  | "none"
  | "crisp_esports"
  | "warm_cinema"
  | "neon_pop"
  | "cool_matte"
  | "high_contrast";

export interface ColorGradeConfig {
  presetId: ColorGradePresetId;
  intensity: number;
}

export interface DetectedKillEvent {
  id: string;
  timestampSec: number;
  confidence: number;
  game: "valorant" | "cs2";
  label: string;
}

export interface KillScanProgressPayload {
  jobId: string;
  progress: number;
  status: "scanning" | "done" | "cancelled" | "error";
}

export type SmartRuleField =
  | "game"
  | "tag"
  | "title"
  | "favorite"
  | "duration_sec"
  | "created_days_ago";

export type SmartRuleOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "includes"
  | "gt"
  | "lt"
  | "gte"
  | "lte";

export interface SmartRuleCondition {
  field: SmartRuleField;
  op: SmartRuleOperator;
  value: string | number | boolean;
}

export interface SmartRules {
  match_mode: "all" | "any";
  conditions: SmartRuleCondition[];
}

export interface RasterizedOverlayDescriptor {
  id: string;
  pngBase64: string;
  startSec: number;
  endSec: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EditorSegment {
  id: string;
  clipId: string;
  clip: ClipSummary;
  startSec: number;
  endSec: number;
  speed: EditorSpeed;
  audioMix: AudioTrackMix[];
  masterVolume: number;
  masterMuted: boolean;
  transitionIn: EditorTransition;
  transitionInDurationSec: number;
  transitionOut: EditorTransitionOut;
  transitionOutDurationSec: number;
  vibrance: number;
  saturation: number;
  framing: EditorFraming;
}

export interface EditorExportOptions {
  preset: EditorExportPreset;
  vertical916: boolean;
  verticalStyle: EditorVerticalStyle;
  normalizeAudio: boolean;
  copyToClipboard: boolean;
  addToLibrary: boolean;
  outputName: string;
  facecamLayout?: FacecamLayoutConfig;
  colorGrade?: ColorGradeConfig;
}

export interface EditorAudioLayer {
  id: string;
  filePath: string;
  title: string;
  durationSec: number;
  timelineOffsetSec: number;
  trimStartSec: number;
  trimEndSec: number;
  volume: number; // 0..200 (percent, default 100)
  muted: boolean;
  isMissing?: boolean;
}

export interface ProbedAudioFile {
  filePath: string;
  title: string;
  durationSec: number;
  codec: string;
  sampleRate: number;
  channels: number;
}

export interface EditorAudioLayerData {
  id: string;
  filePath: string;
  title: string;
  durationSec: number;
  timelineOffsetSec: number;
  trimStartSec: number;
  trimEndSec: number;
  volume: number;
  muted: boolean;
}

export interface MissingProjectAudioLayer {
  layerId: string;
  title: string;
  filePath: string;
  reason: "file_missing";
}

export interface EditorAudioLayerInput {
  filePath: string;
  timelineOffsetSec: number;
  trimStartSec: number;
  trimEndSec: number;
  volume: number;
  muted: boolean;
}

export interface StartEditorExportRequest {
  segments: Array<{
    clipId: string;
    startSec: number;
    endSec: number;
    speed: EditorSpeed;
    audioMix: AudioTrackMix[];
    masterVolume: number;
    masterMuted: boolean;
    transitionIn: EditorTransition;
    transitionInDurationSec: number;
    crossfadeDurationSec: number;
    transitionOut: EditorTransitionOut;
    transitionOutDurationSec: number;
    vibrance: number;
    saturation: number;
    framing: EditorFraming;
  }>;
  audioLayers: EditorAudioLayerInput[];
  preset: EditorExportPreset;
  verticalStyle: EditorVerticalStyle | "none";
  verticalMode?: "none" | "blur" | "crop" | "facecam_split" | "facecam_circle";
  facecamLayout?: FacecamLayoutConfig;
  overlays?: EditorOverlayItem[];
  rasterizedOverlays?: RasterizedOverlayDescriptor[];
  colorGrade?: ColorGradeConfig;
  normalizeAudio: boolean;
  copyToClipboard: boolean;
  addToLibrary: boolean;
  outputName?: string | null;
}

export interface EditorProjectSummary {
  id: string;
  name: string;
  segmentCount: number;
  totalDurationSec: number;
  createdAt: string;
  updatedAt: string;
}

export interface EditorClipSnapshot {
  title: string | null;
  fileName: string;
  durationSec: number;
  gameName: string;
}

export interface EditorProjectSegmentData {
  id: string;
  clipId: string;
  startSec: number;
  endSec: number;
  speed: EditorSpeed;
  audioMix: AudioTrackMix[];
  masterVolume: number;
  masterMuted: boolean;
  transitionIn: EditorTransition;
  transitionInDurationSec?: number;
  transitionOut?: EditorTransitionOut;
  transitionOutDurationSec?: number;
  vibrance: number;
  saturation: number;
  framing: EditorFraming;
  clipSnapshot?: EditorClipSnapshot;
}

export interface EditorProjectPayload {
  version: 1 | 2;
  segments: EditorProjectSegmentData[];
  audioLayers?: EditorAudioLayerData[];
  overlays?: EditorOverlayItem[];
  exportOptions: EditorExportOptions;
}

export interface SaveEditorProjectRequest {
  id?: string | null;
  name: string;
  segmentCount: number;
  totalDurationSec: number;
  data: EditorProjectPayload;
}

export interface MissingProjectSegment {
  segmentIndex: number;
  clipId: string;
  title: string;
  fileName: string;
  reason: "deleted" | "file_missing";
}

export interface EditorProjectDetail {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  segments: EditorSegment[];
  audioLayers: EditorAudioLayer[];
  overlays?: EditorOverlayItem[];
  exportOptions: EditorExportOptions;
}

export interface LoadEditorProjectResult {
  project: EditorProjectDetail;
  missingSegments: MissingProjectSegment[];
  missingAudioLayers: MissingProjectAudioLayer[];
}

export type MarkerColor = "blue" | "amber" | "emerald" | "rose";

export interface ClipMarker {
  id: string;
  clipId: string;
  timeSec: number;
  label: string;
  color: MarkerColor;
  createdAt: string;
}

export type CustomPresetContainer = "mp4" | "mkv" | "webm";
export type CustomPresetResolution =
  | "source"
  | "1080p"
  | "720p"
  | "vertical_blur_9_16"
  | "vertical_crop_9_16";
export type CustomPresetFps = "source" | "60" | "30";

export interface CustomExportPreset {
  id: string;
  name: string;
  container: CustomPresetContainer;
  targetSizeMb: number | null;
  videoBitrateKbps: number | null;
  resolution: CustomPresetResolution;
  fps: CustomPresetFps;
  audioNormalize: boolean;
  stretch169: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomPresetInput {
  name: string;
  container: CustomPresetContainer;
  targetSizeMb: number | null;
  videoBitrateKbps: number | null;
  resolution: CustomPresetResolution;
  fps: CustomPresetFps;
  audioNormalize: boolean;
  stretch169: boolean;
}

export interface BatchExportStartResult {
  batchId: string;
  total: number;
}

export interface BatchExportErrorItem {
  clipId: string;
  fileName: string;
  error: string;
}

export interface BatchExportProgressPayload {
  batchId: string;
  currentIndex: number;
  total: number;
  currentClipId: string;
  currentFileName: string;
  clipPercent: number;
  completedCount: number;
  failedCount: number;
}

export interface BatchExportCompletedPayload {
  batchId: string;
  completedCount: number;
  failedCount: number;
  outputDir: string;
  lastOutputPath: string | null;
  cancelled: boolean;
  errors: BatchExportErrorItem[];
}
