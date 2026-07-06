import React from "react";
import type { CSSProperties } from "react";
import type { TelopTemplate } from "../contracts";
import { baseFontSize } from "../config";
import {
  FONT_GOTHIC,
  FONT_MARU,
  FONT_MINCHO,
  FONT_HANDWRITING,
  FONT_THIN_GOTHIC,
} from "./fonts";

/**
 * Japanese-subtitle style registry. Each template renders the given text
 * with its font/color/stroke/background. Font size scales with the
 * composition format via `baseFontSize`. Genre map lives in
 * docs/TELOP_EFFECT_CATALOG.md.
 */

const JP_FONT = FONT_GOTHIC;

export interface TelopStyleProps {
  text: string;
  /** Optional per-character renderer (used by charByChar animation). */
  renderChar?: (char: string, index: number) => React.ReactNode;
}

type TelopComponent = React.FC<TelopStyleProps>;

/** Build a thick text outline using layered text-shadows. */
function strokeShadow(color: string, px: number, steps = 8): string {
  const offsets: string[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (Math.PI * 2 * i) / steps;
    const dx = Math.round(Math.cos(a) * px);
    const dy = Math.round(Math.sin(a) * px);
    offsets.push(`${dx}px ${dy}px 0 ${color}`);
  }
  return offsets.join(", ");
}

/** TV-style double outline (袋文字): inner stroke + wider outer stroke. */
function doubleStroke(inner: string, innerPx: number, outer: string, outerPx: number): string {
  return `${strokeShadow(inner, innerPx)}, ${strokeShadow(outer, outerPx, 16)}`;
}

function Base({
  text,
  renderChar,
  style,
}: TelopStyleProps & { style: CSSProperties }): React.ReactElement {
  const content =
    renderChar != null
      ? Array.from(text).map((ch, i) => (
          <React.Fragment key={i}>{renderChar(ch, i)}</React.Fragment>
        ))
      : text;
  return (
    <span
      style={{
        fontFamily: JP_FONT,
        fontWeight: 900,
        lineHeight: 1.45,
        letterSpacing: "0.06em",
        display: "inline-block",
        padding: "0.22em 0.7em",
        whiteSpace: "pre-wrap",
        ...style,
      }}
    >
      {content}
    </span>
  );
}

const stroke = Math.max(2, Math.round(baseFontSize * 0.08));

const whiteBlue: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: baseFontSize,
      textShadow: strokeShadow("#1565c0", stroke),
    }}
  />
);

const whiteBlueV2: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: baseFontSize,
      // Solid filled caption box (no text stroke → no jagged edges).
      backgroundColor: "#0d47a1",
      borderRadius: "0.16em",
      boxShadow: "0 6px 22px rgba(0,0,0,0.4)",
    }}
  />
);

const varietyWhite: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: Math.round(baseFontSize * 0.92),
      padding: "0.08em 0.18em",
      lineHeight: 1.18,
      letterSpacing: 0,
      textShadow: strokeShadow("#111111", Math.max(stroke + 1, 4)),
    }}
  />
);

const varietyPink: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ff7bd5",
      fontSize: Math.round(baseFontSize * 0.94),
      padding: "0.08em 0.18em",
      lineHeight: 1.18,
      letterSpacing: 0,
      textShadow: strokeShadow("#ffffff", Math.max(stroke, 3)),
      filter: "drop-shadow(0 3px 0 rgba(0,0,0,0.45))",
    }}
  />
);

const red: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ff1744",
      fontSize: Math.round(baseFontSize * 1.05),
      textShadow: strokeShadow("#ffffff", stroke),
    }}
  />
);

const orangeGradient: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      fontSize: Math.round(baseFontSize * 1.05),
      background: "linear-gradient(180deg, #ffd54f 0%, #ff8f00 100%)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      WebkitTextFillColor: "transparent",
      // gradient fill kills text-shadow stroke; use a drop-shadow filter.
      filter: `drop-shadow(0 0 ${stroke}px #5d2e00)`,
    }}
  />
);

const blackOnWhite: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#111111",
      fontSize: baseFontSize,
      backgroundColor: "rgba(255,255,255,0.92)",
      borderRadius: "0.12em",
      boxShadow: "0 4px 18px rgba(0,0,0,0.35)",
    }}
  />
);

const cruelNavy: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#e3f2fd",
      fontSize: baseFontSize,
      backgroundColor: "rgba(13,27,62,0.9)",
      borderRadius: "0.1em",
      textShadow: strokeShadow("#01163b", Math.max(1, stroke - 1)),
    }}
  />
);

const purpleGradient: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      fontSize: baseFontSize,
      background: "linear-gradient(180deg, #b388ff 0%, #6a1b9a 100%)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      WebkitTextFillColor: "transparent",
      filter: `drop-shadow(0 0 ${stroke}px #1a0033)`,
    }}
  />
);

// --- Business / explainer ---------------------------------------------------

const bizNavyBand: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: baseFontSize,
      fontWeight: 800,
      backgroundColor: "#16324f",
      borderLeft: "0.18em solid #f5b301",
      borderRadius: "0.08em",
      boxShadow: "0 6px 20px rgba(0,0,0,0.35)",
    }}
  />
);

const bizWhiteBand: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#1a1a1a",
      fontSize: baseFontSize,
      fontWeight: 800,
      backgroundColor: "rgba(255,255,255,0.96)",
      borderLeft: "0.18em solid #16324f",
      borderRadius: "0.08em",
      boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
    }}
  />
);

const markerYellow: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#111111",
      fontSize: baseFontSize,
      fontWeight: 900,
      // Highlighter-pen band across the lower half of the glyphs.
      background: "linear-gradient(180deg, transparent 42%, #ffe94d 42%)",
      padding: "0.1em 0.3em",
    }}
  />
);

const bizBlackBand: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: baseFontSize,
      fontWeight: 700,
      backgroundColor: "rgba(0,0,0,0.62)",
      borderRadius: "0.06em",
    }}
  />
);

// --- News / lower thirds -----------------------------------------------------

const newsLowerThird: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: Math.round(baseFontSize * 0.92),
      fontWeight: 800,
      background: "linear-gradient(180deg, #1565c0 0%, #0d47a1 100%)",
      borderTop: "0.07em solid #ffd600",
      borderRadius: "0.04em",
      letterSpacing: "0.04em",
      boxShadow: "0 4px 14px rgba(0,0,0,0.4)",
    }}
  />
);

const breakingRed: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: Math.round(baseFontSize * 0.96),
      fontWeight: 900,
      backgroundColor: "#d32f2f",
      letterSpacing: "0.1em",
      borderRadius: "0.04em",
      boxShadow: "0 4px 14px rgba(0,0,0,0.4)",
    }}
  />
);

// --- Variety / entertainment (TV-style) --------------------------------------

const varietyYellow: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffe600",
      fontSize: baseFontSize,
      padding: "0.08em 0.2em",
      lineHeight: 1.2,
      letterSpacing: 0,
      textShadow: strokeShadow("#111111", Math.max(stroke + 1, 4)),
      filter: "drop-shadow(0 4px 0 rgba(0,0,0,0.4))",
    }}
  />
);

const varietyDouble: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: baseFontSize,
      padding: "0.08em 0.2em",
      lineHeight: 1.2,
      letterSpacing: 0,
      // 袋文字: black inner edge + yellow outer edge.
      textShadow: doubleStroke("#111111", stroke, "#ffd600", stroke * 2),
      filter: "drop-shadow(0 4px 2px rgba(0,0,0,0.35))",
    }}
  />
);

const popShadow: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: Math.round(baseFontSize * 1.05),
      lineHeight: 1.2,
      textShadow: `${strokeShadow("#111111", stroke)}, 0.14em 0.14em 0 #2979ff`,
    }}
  />
);

const hammerCallout: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#111111",
      backgroundColor: "#fff200",
      fontSize: baseFontSize,
      padding: "0.1em 0.24em",
      lineHeight: 1.08,
      letterSpacing: 0,
      whiteSpace: "pre",
      textShadow: "none",
      border: "3px solid #111111",
      borderRadius: 0,
      boxShadow: "0 7px 0 rgba(0,0,0,0.5)",
    }}
  />
);

// --- Cool / cinematic / gaming ------------------------------------------------

const coolMincho: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      fontFamily: FONT_MINCHO,
      fontWeight: 600,
      color: "#ffffff",
      fontSize: Math.round(baseFontSize * 0.9),
      letterSpacing: "0.18em",
      textShadow: "0 2px 14px rgba(0,0,0,0.65)",
    }}
  />
);

const cinemaSubtitle: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      fontFamily: FONT_THIN_GOTHIC,
      fontWeight: 500,
      color: "#f5f5f5",
      fontSize: Math.round(baseFontSize * 0.68),
      letterSpacing: "0.12em",
      textShadow: "0 1px 8px rgba(0,0,0,0.75)",
    }}
  />
);

const neonCyan: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#eafffe",
      fontSize: baseFontSize,
      fontWeight: 800,
      letterSpacing: "0.08em",
      textShadow:
        "0 0 4px #7df9ff, 0 0 12px #00e5ff, 0 0 28px #00b8d4, 0 0 56px #0091ea",
    }}
  />
);

const glitchRGB: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      color: "#ffffff",
      fontSize: baseFontSize,
      fontWeight: 800,
      letterSpacing: "0.06em",
      textShadow:
        "0.06em 0 0 rgba(255,0,60,0.85), -0.06em 0 0 rgba(0,255,255,0.85), 0 2px 10px rgba(0,0,0,0.6)",
    }}
  />
);

const luxuryGold: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      fontFamily: FONT_MINCHO,
      fontWeight: 700,
      fontSize: baseFontSize,
      letterSpacing: "0.14em",
      background: "linear-gradient(180deg, #f9e9a0 0%, #e0b64f 45%, #a97b1e 100%)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      WebkitTextFillColor: "transparent",
      filter: `drop-shadow(0 0 ${stroke}px rgba(30,20,0,0.9))`,
    }}
  />
);

// --- Cute / pop ---------------------------------------------------------------

const cuteMaruPink: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      fontFamily: FONT_MARU,
      color: "#ff77b0",
      fontSize: baseFontSize,
      lineHeight: 1.3,
      // 袋文字: thick white edge + soft pink outer edge.
      textShadow: doubleStroke("#ffffff", stroke, "#ffc7de", stroke * 2),
      filter: "drop-shadow(0 3px 2px rgba(120,40,80,0.25))",
    }}
  />
);

const cafeBrown: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      fontFamily: FONT_MARU,
      color: "#6b4a2f",
      fontSize: Math.round(baseFontSize * 0.94),
      backgroundColor: "rgba(255,247,231,0.95)",
      borderRadius: "0.6em",
      boxShadow: "0 4px 14px rgba(90,60,30,0.3)",
    }}
  />
);

const cutePop: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      fontFamily: FONT_MARU,
      color: "#ffffff",
      fontSize: baseFontSize,
      lineHeight: 1.3,
      textShadow: strokeShadow("#ff6fae", Math.max(stroke + 1, 4), 16),
      filter: "drop-shadow(0 0.09em 0 rgba(0,0,0,0.18))",
    }}
  />
);

const handwriting: TelopComponent = (p) => (
  <Base
    {...p}
    style={{
      fontFamily: FONT_HANDWRITING,
      fontWeight: 600,
      color: "#ffffff",
      fontSize: baseFontSize,
      letterSpacing: "0.04em",
      textShadow: strokeShadow("#333333", Math.max(2, stroke - 1)),
    }}
  />
);

export const TELOP_TEMPLATES: Record<TelopTemplate, TelopComponent> = {
  whiteBlue,
  whiteBlueV2,
  varietyWhite,
  varietyPink,
  red,
  orangeGradient,
  blackOnWhite,
  cruelNavy,
  purpleGradient,
  bizNavyBand,
  bizWhiteBand,
  markerYellow,
  bizBlackBand,
  newsLowerThird,
  breakingRed,
  varietyYellow,
  varietyDouble,
  popShadow,
  hammerCallout,
  coolMincho,
  cinemaSubtitle,
  neonCyan,
  glitchRGB,
  luxuryGold,
  cuteMaruPink,
  cafeBrown,
  cutePop,
  handwriting,
};
