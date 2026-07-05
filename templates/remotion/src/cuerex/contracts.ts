// Cuerex data contracts — the type-level interface between the engine
// (src/cuerex/) and the project data (src/data/*.ts).
//
// Types flow ONE way: src/data/*.ts import these contracts; the engine never
// imports types from src/data/. (The engine does import the data *values*, e.g.
// `telopData`, which is the sanctioned "engine reads project data" direction.)
// Keeping the contracts here makes src/cuerex/ a self-contained, swappable
// runtime. See ARCHITECTURE.md and src/cuerex/README.md.

// --- Telop (字幕) -----------------------------------------------------------
export type TelopTemplate =
  | "whiteBlue"
  | "whiteBlueV2" // main
  | "red"
  | "orangeGradient" // emphasis
  | "blackOnWhite"
  | "cruelNavy"
  | "purpleGradient"; // negative

export type TelopAnimation =
  | "none"
  | "slideIn"
  | "fadeOnly"
  | "slideFromLeft"
  | "fadeBlurFromBottom"
  | "slideLeftFadeBlur"
  | "fadeFromRight"
  | "fadeFromLeft"
  | "charByChar";

export interface Telop {
  id: string;
  start: number;
  end: number;
  text: string;
  template: TelopTemplate;
  animation: TelopAnimation;
}

// --- Cut (kept segments, source-time) --------------------------------------
export interface KeepSegment {
  clipId?: string;
  sourceStart: number;
  sourceEnd: number;
  reason?: string;
}

// --- Composition (which source, in what box, over time) --------------------
export type Slot = "main" | "sub";
export type Box = "full" | "pip" | "leftHalf" | "rightHalf";

export interface Region {
  source: Slot;
  box: Box;
  /** Optional explicit placement (fractions of the frame, 0..1). Overrides `box`. */
  rect?: { xPct: number; yPct: number; wPct: number; hPct: number };
  /** How the source fills its region. Default: cover. */
  fit?: "cover" | "contain";
  radiusPx?: number; // rounded corners (pip)
  borderPx?: number; // border width (pip)
  // Paint order = array order; later regions draw on top (place pip after full).
}

export interface CompositionSegment {
  id: string;
  start: number;
  end: number;
  regions: Region[];
}

// --- Segment titles (section banners) --------------------------------------
export interface SegmentTitle {
  id: string;
  start: number;
  end: number;
  text: string;
}

// --- Inserted images / motion clips ----------------------------------------
export interface InsertImage {
  id: string;
  start: number;
  end: number;
  src: string; // public/images/...
  widthPct: number; // 0..1 of composition width
  position: "center" | "top" | "bottom" | "topRight" | "bottomRight";
  animation?: TelopAnimation;
}

export interface InsertClip {
  id: string;
  start: number;
  end: number;
  src: string; // public/clips/...
  widthPct: number; // 0..1 of composition width; ignored when position === "fullscreen"
  position: "center" | "top" | "bottom" | "topRight" | "bottomRight" | "fullscreen";
  animation?: TelopAnimation; // entrance animation of the clip container
  muted?: boolean; // default true; set false to keep the clip's own audio
  sourceStart?: number; // source-time trim-in seconds (default 0)
}

// --- Audio (sound effects / background music) ------------------------------
export interface Se {
  id: string;
  at: number;
  src: string; // public/se/...
  volume?: number;
  end?: number; // edited-timeline end sec (editor extension: trim + fadeOut anchor)
  fadeIn?: number; // seconds (editor extension)
  fadeOut?: number; // seconds (editor extension; requires end)
}

export interface Bgm {
  src: string; // public/bgm/...
  volume: number;
  start: number;
  id?: string; // editor extension (stable addressing)
  end?: number; // edited-timeline end sec (editor extension: bounds the loop)
  fadeIn?: number; // seconds (editor extension)
  fadeOut?: number; // seconds (editor extension; requires end)
}

// --- Thumbnail / title card -------------------------------------------------
export interface ThumbnailData {
  title: string;
  titleLines?: { text: string; color?: string }[];
  subtitle?: string;
  bg: string;
  accent?: string;
  fg?: string;
  titleScale?: number;
  image?: string;
  character?: string;
  speech?: string;
}
