// Cuerex data contracts — the type-level interface between the engine
// (src/cuerex/) and the project data (src/data/*.ts).
//
// Types flow ONE way: src/data/*.ts import these contracts; the engine never
// imports types from src/data/. (The engine does import the data *values*, e.g.
// `telopData`, which is the sanctioned "engine reads project data" direction.)
// Keeping the contracts here makes src/cuerex/ a self-contained, swappable
// runtime. See ARCHITECTURE.md and src/cuerex/README.md.

// --- Telop (字幕) -----------------------------------------------------------
// Genre-organized style registry. See docs/TELOP_EFFECT_CATALOG.md for the
// visual catalog (colors, fonts, recommended animations per genre).
export type TelopTemplate =
  // classic (pre-catalog)
  | "whiteBlue"
  | "whiteBlueV2" // main
  | "varietyWhite" // variety / skit
  | "varietyPink"
  | "red"
  | "orangeGradient" // emphasis
  | "blackOnWhite"
  | "cruelNavy"
  | "purpleGradient" // negative
  // business / explainer
  | "bizNavyBand"
  | "bizWhiteBand"
  | "markerYellow"
  | "bizBlackBand"
  // news / lower thirds
  | "newsLowerThird"
  | "breakingRed"
  // variety / entertainment (TV-style)
  | "varietyYellow"
  | "varietyDouble"
  | "popShadow"
  | "hammerCallout"
  // cool / cinematic / gaming
  | "coolMincho"
  | "cinemaSubtitle"
  | "neonCyan"
  | "glitchRGB"
  | "luxuryGold"
  // cute / pop
  | "cuteMaruPink"
  | "cafeBrown"
  | "cutePop"
  | "handwriting";

export type TelopAnimation =
  // classic (pre-catalog)
  | "none"
  | "slideIn"
  | "fadeOnly"
  | "slideFromLeft"
  | "fadeBlurFromBottom"
  | "slideLeftFadeBlur"
  | "fadeFromRight"
  | "fadeFromLeft"
  | "charByChar"
  // catalog additions
  | "popIn" // bounce-in (variety / cute staple)
  | "dropIn" // falls from above and lands with a bounce
  | "zoomPunch" // big→small "don!" reveal
  | "shake" // continuous tremble (fear / anger / cold)
  | "rotateIn" // rotates in with a slight overshoot
  | "blurIn" // sharpens from a blur (cinematic)
  | "wipeRight" // masked reveal, left→right (news bands)
  | "tracking" // letter-spacing settles in (cinematic titles)
  | "pulse" // continuous soft pulsing (cute emphasis)
  | "charBounce"; // per-character hop reveal (cute / kids)

export interface Telop {
  id: string;
  start: number;
  end: number;
  text: string;
  template: TelopTemplate;
  animation: TelopAnimation;
}

// --- Cut (kept segments, source-time) --------------------------------------
/** Transition INTO a segment from the previous one, anchored at the cut. */
export type TransitionType = "crossfade" | "dipToBlack" | "dipToWhite";

export interface Transition {
  type: TransitionType;
  duration: number; // seconds
}

export interface KeepSegment {
  clipId?: string;
  sourceStart: number;
  sourceEnd: number;
  reason?: string;
  /**
   * Playback rate (editor extension). 2 = 2x fast, 0.5 = slow motion.
   * Edited duration of the segment = (sourceEnd - sourceStart) / speed.
   */
  speed?: number;
  /** Transition from the previous segment into this one (editor extension). */
  transition?: Transition;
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
  position?: "top" | "bottom";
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

// --- Video effects (applied to the footage stack, not captions) -------------
// Rendered by VideoEffects (src/cuerex/layers/EffectLayer.tsx), driven by
// src/data/effectData.ts. See docs/TELOP_EFFECT_CATALOG.md for the catalog.
export type EffectType =
  | "zoomIn" // slow Ken Burns push-in
  | "zoomOut" // slow pull-back
  | "punchIn" // quick reaction zoom
  | "shake" // camera shake (impact / laughter)
  | "flashWhite" // white flash (accent / pseudo-transition)
  | "flashBlack" // black dip
  | "vignette" // darkened corners (cinematic)
  | "monochrome" // grayscale (flashback / despair gag)
  | "sepia" // sepia (memories / retro)
  | "blur" // full-frame blur (scene change / dream)
  | "dreamGlow" // soft bloom (emotional / beauty)
  | "glitch" // digital glitch (gaming / cool openers)
  | "focusLines" // manga focus lines (集中線)
  | "sparkle" // twinkling particles (cute / beauty)
  | "lightLeak"; // film light leak (emotional vlog)

export interface Effect {
  id: string;
  start: number; // edited-timeline seconds
  end: number;
  type: EffectType;
  /** 0..1 strength; each effect maps it to a sensible range. Default 0.5. */
  intensity?: number;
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
