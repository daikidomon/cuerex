import React from "react";
import type { CSSProperties } from "react";
import type { TelopTemplate } from "../../data/telopData";
import { baseFontSize } from "../config";

/**
 * Japanese-subtitle style registry. Each template renders the given text
 * with its font/color/stroke/background. Font size scales with the
 * composition format via `baseFontSize`.
 */

const JP_FONT =
  '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';

export interface TelopStyleProps {
  text: string;
  /** Optional per-character renderer (used by charByChar animation). */
  renderChar?: (char: string, index: number) => React.ReactNode;
}

type TelopComponent = React.FC<TelopStyleProps>;

/** Build a thick text outline using layered text-shadows. */
function strokeShadow(color: string, px: number): string {
  const offsets: string[] = [];
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const a = (Math.PI * 2 * i) / steps;
    const dx = Math.round(Math.cos(a) * px);
    const dy = Math.round(Math.sin(a) * px);
    offsets.push(`${dx}px ${dy}px 0 ${color}`);
  }
  return offsets.join(", ");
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

export const TELOP_TEMPLATES: Record<TelopTemplate, TelopComponent> = {
  whiteBlue,
  whiteBlueV2,
  red,
  orangeGradient,
  blackOnWhite,
  cruelNavy,
  purpleGradient,
};
