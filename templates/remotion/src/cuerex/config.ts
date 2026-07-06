import projectConfigJson from "../../project-config.json";
import type { TelopTemplate, TelopAnimation } from "./contracts";

export type VideoFormat = "16:9" | "9:16" | "1:1";

/** Where captions sit vertically. */
export type TelopPosition = "center" | "lowerThird";

/** Scene-header (segment title) visual style. */
export type SegmentHeaderStyle = "bar" | "chip" | "pill" | "terminal" | "eraYellow";

/** Fractions of the composition height kept clear of platform UI (0..1). */
export interface SafeArea {
  top: number;
  bottom: number;
}

/** Display defaults injected by common/style templates (see ../../presets/). */
export interface Theme {
  telopDefaultTemplate: TelopTemplate;
  telopDefaultAnimation: TelopAnimation;
  telopFontScale: number; // multiplier on the base caption font size
  telopPosition: TelopPosition;
  telopY?: number; // optional absolute center position, as a fraction of height
  telopMaxWidthPct?: number; // optional caption max width, as a fraction of width
  safeArea: SafeArea;
  segmentHeader: { style: SegmentHeaderStyle }; // per-scene top label style
}

// --------------------------------------------------------------------------- //
// Edit mode / multi-source model (see ../../editmodes/ and docs/COMPOSE_DESIGN.md)
// --------------------------------------------------------------------------- //
export type EditMode = "solo" | "compose";
export type AudioTrack = "main" | "sub" | "audio";
export type PipPosition = "topRight" | "bottomRight" | "topLeft" | "bottomLeft";
export type ComposerTemplate =
  | "none"
  | "fixed-pip"
  | "dualcam-basic"
  | "screencast"
  | "vlog"
  | "interview"
  | (string & {});

export interface Sources {
  main: string; // 動画1 — required
  sub?: string; // 動画2 — optional (Composer templates)
  audio?: string; // 音声 — optional external track
}
/** A base-timeline clip (the base track is an ordered sequence of clips). */
export interface Clip {
  id: string;
  src: string;
  type?: "video" | "image"; // default "video"; "image" = a static card (no audio)
  durationSec?: number; // for image clips: the card length (used as cutData sourceEnd)
}
export interface SyncOffsets {
  subOffsetSec: number;
  audioOffsetSec: number;
}
export interface PipParams {
  position: PipPosition;
  widthPct: number; // pip width as a fraction of composition width
}
export interface ComposerParams {
  pip: PipParams;
  [key: string]: unknown;
}
export interface ComposerParamsInput {
  pip?: Partial<PipParams>;
  [key: string]: unknown;
}
export interface ComposerConfig {
  template?: ComposerTemplate;
  params?: ComposerParamsInput;
}
export type ModeParams = ComposerParams;

export interface ProjectConfig {
  projectName: string;
  format: VideoFormat;
  fps: number;
  language: string;
  whisperModel: string;
  speakerDiarization: boolean;

  // Source model (preferred). `sourceVideo` is the legacy single-source field.
  editMode?: EditMode;
  sources?: Partial<Sources>;
  clips?: Clip[]; // base-timeline clip registry (id -> file); empty => one "main"
  sourceVideo?: string; // legacy => sources.main, editMode "solo"
  sync?: Partial<SyncOffsets>;
  audioTrack?: AudioTrack;
  composer?: ComposerConfig;
  modeParams?: { pip?: Partial<PipParams> }; // legacy composer params

  // Template-injected display defaults (see ../../presets/).
  commonTemplate?: string; // platform/layout template (new)
  styleTemplate?: string; // content/style template (new)
  preset?: string;
  theme?: Partial<Theme>;
  pacing?: { maxTelopChars?: number };
}

export interface FormatPreset {
  width: number;
  height: number;
  label: string;
}

export const FORMAT_PRESETS: Record<VideoFormat, FormatPreset> = {
  "16:9": { width: 1920, height: 1080, label: "YouTube (横)" },
  "9:16": { width: 1080, height: 1920, label: "Shorts/Reels (縦)" },
  "1:1": { width: 1080, height: 1080, label: "Instagram (正方形)" },
};

export const projectConfig: ProjectConfig = projectConfigJson as ProjectConfig;

const format = FORMAT_PRESETS[projectConfig.format];

export const isPortrait = format.height > format.width;

/**
 * Fallback theme when no common/style template set one (or only set some keys).
 * Reproduces the pre-template behavior so a project with no `theme` still
 * renders the same.
 */
const DEFAULT_THEME: Theme = {
  telopDefaultTemplate: "whiteBlue",
  telopDefaultAnimation: "fadeOnly",
  telopFontScale: 1,
  telopPosition: "lowerThird",
  safeArea: { top: 0.05, bottom: isPortrait ? 0.16 : 0.07 },
  // Portrait is narrow → a centered chip fits best; landscape → a left pill.
  segmentHeader: { style: isPortrait ? "chip" : "pill" },
};

const theme: Theme = {
  ...DEFAULT_THEME,
  ...(projectConfig.theme ?? {}),
  safeArea: { ...DEFAULT_THEME.safeArea, ...(projectConfig.theme?.safeArea ?? {}) },
  segmentHeader: {
    ...DEFAULT_THEME.segmentHeader,
    ...(projectConfig.theme?.segmentHeader ?? {}),
  },
};

// Normalize the source model (with legacy `sourceVideo` back-compat).
const sources: Sources = {
  main: projectConfig.sources?.main ?? projectConfig.sourceVideo ?? "public/source/input.mp4",
  sub: projectConfig.sources?.sub,
  audio: projectConfig.sources?.audio,
};

const editMode: EditMode = projectConfig.editMode ?? "solo";

// Base-timeline clips. A single-source project is one clip named "main".
const clips: Clip[] =
  projectConfig.clips && projectConfig.clips.length
    ? projectConfig.clips
    : [{ id: "main", src: sources.main }];

const sync: SyncOffsets = {
  subOffsetSec: projectConfig.sync?.subOffsetSec ?? 0,
  audioOffsetSec: projectConfig.sync?.audioOffsetSec ?? 0,
};

// Which audio plays. Explicit wins; else external audio if present, else main.
const audioTrack: AudioTrack =
  projectConfig.audioTrack ?? (sources.audio ? "audio" : "main");

const DEFAULT_PIP: PipParams = {
  position: isPortrait ? "topRight" : "bottomRight",
  widthPct: 0.28,
};

const composerTemplate: ComposerTemplate =
  projectConfig.composer?.template ?? (editMode === "compose" ? "fixed-pip" : "none");

const composerParams: ComposerParams = {
  ...(projectConfig.composer?.params ?? {}),
  pip: {
    ...DEFAULT_PIP,
    ...(projectConfig.modeParams?.pip ?? {}),
    ...(projectConfig.composer?.params?.pip ?? {}),
  },
};

const composer: { template: ComposerTemplate; params: ComposerParams } = {
  template: composerTemplate,
  params: composerParams,
};

// Legacy alias. Existing render code and projects can keep referring to
// `modeParams.pip`; new config should write `composer.params.pip`.
const modeParams: ModeParams = composer.params;

/** Resolved render dimensions/fps + theme + source model for the active project. */
export const resolved: {
  width: number;
  height: number;
  fps: number;
  format: VideoFormat;
  theme: Theme;
  editMode: EditMode;
  sources: Sources;
  clips: Clip[];
  sync: SyncOffsets;
  audioTrack: AudioTrack;
  composer: { template: ComposerTemplate; params: ComposerParams };
  modeParams: ModeParams;
} = {
  width: format.width,
  height: format.height,
  fps: projectConfig.fps,
  format: projectConfig.format,
  theme,
  editMode,
  sources,
  clips,
  sync,
  audioTrack,
  composer,
  modeParams,
};

/** Resolve a clip id to its registry entry. */
export function clipById(id: string): Clip | undefined {
  return resolved.clips.find((x) => x.id === id);
}

/** Resolve a clip id to its source path (falls back to the main source). */
export function clipPathById(id: string): string {
  return clipById(id)?.src ?? resolved.sources.main;
}

/**
 * Base font size scaled to the composition (and the active template font scale).
 * Telop templates derive sizes from this so the same data renders sensibly
 * across formats.
 */
export const baseFontSize = Math.round(resolved.height * 0.06 * theme.telopFontScale);
