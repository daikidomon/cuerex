import React from "react";
import type { CSSProperties } from "react";
import { interpolate, spring } from "remotion";
import type { EffectType } from "../contracts";

/**
 * Video-effect registry. Each effect maps a frame (relative to the effect's
 * own start) + intensity (0..1) to a container style applied to the footage
 * stack and/or an overlay node drawn on top of it. Pure CSS/SVG — no extra
 * assets — so effects render identically in Studio and headless renders.
 * Catalog: docs/TELOP_EFFECT_CATALOG.md.
 */

export interface EffectContext {
  frame: number; // relative to the effect's start
  fps: number;
  durationInFrames: number; // of the effect window
}

export interface EffectRender {
  /** Applied to the wrapper around the footage layers. */
  style?: CSSProperties;
  /** Drawn on top of the footage layers (below captions). */
  overlay?: React.ReactNode;
}

export type EffectFn = (ctx: EffectContext, intensity: number) => EffectRender;

/** Effect progress 0..1 across its window. */
function progress(ctx: EffectContext): number {
  return Math.min(1, Math.max(0, ctx.frame / Math.max(1, ctx.durationInFrames)));
}

/** Deterministic pseudo-random in [0,1) — stable across renders/resume. */
function rand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const fullCover: CSSProperties = {
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
};

// --- Camera moves -------------------------------------------------------------

const zoomIn: EffectFn = (ctx, i) => {
  const s = 1 + 0.16 * i * 2 * progress(ctx);
  return { style: { transform: `scale(${s})` } };
};

const zoomOut: EffectFn = (ctx, i) => {
  const s = 1 + 0.16 * i * 2 * (1 - progress(ctx));
  return { style: { transform: `scale(${s})` } };
};

const punchIn: EffectFn = (ctx, i) => {
  const p = spring({
    frame: ctx.frame,
    fps: ctx.fps,
    config: { damping: 200 },
    durationInFrames: 6,
  });
  const s = 1 + 0.18 * i * 2 * p;
  return { style: { transform: `scale(${s})` } };
};

const shake: EffectFn = (ctx, i) => {
  const amp = 18 * i * 2;
  const f = ctx.frame;
  // Decay over the window so the impact reads strongest at the start.
  const decay = 1 - 0.6 * progress(ctx);
  const x = (Math.sin(f * 2.3) + Math.sin(f * 4.1) * 0.5) * amp * decay;
  const y = (Math.cos(f * 3.1) + Math.cos(f * 5.3) * 0.4) * amp * 0.6 * decay;
  const r = Math.sin(f * 1.7) * 0.5 * i * 2 * decay;
  return {
    style: { transform: `translate(${x}px, ${y}px) rotate(${r}deg) scale(1.04)` },
  };
};

// --- Flashes -------------------------------------------------------------------

function flash(color: string): EffectFn {
  return (ctx, i) => {
    const op =
      interpolate(ctx.frame, [0, 2, ctx.durationInFrames], [1, 1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }) * Math.min(1, i * 2);
    return {
      overlay: <div style={{ ...fullCover, backgroundColor: color, opacity: op }} />,
    };
  };
}

const flashWhite = flash("#ffffff");
const flashBlack = flash("#000000");

// --- Color grades ----------------------------------------------------------------

const vignette: EffectFn = (_ctx, i) => ({
  overlay: (
    <div
      style={{
        ...fullCover,
        background: `radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,${
          0.62 * i * 2
        }) 100%)`,
      }}
    />
  ),
});

const monochrome: EffectFn = (_ctx, i) => ({
  style: { filter: `grayscale(${Math.min(1, i * 2)}) contrast(1.05)` },
});

const sepia: EffectFn = (_ctx, i) => ({
  style: { filter: `sepia(${Math.min(1, i * 2)}) contrast(1.02)` },
});

const blur: EffectFn = (_ctx, i) => ({
  style: { filter: `blur(${12 * i * 2}px)` },
});

const dreamGlow: EffectFn = (_ctx, i) => ({
  style: { filter: "saturate(1.15) brightness(1.05)" },
  overlay: (
    <div
      style={{
        ...fullCover,
        background:
          "radial-gradient(ellipse at 50% 40%, rgba(255,255,255,0.55) 0%, transparent 65%)",
        opacity: 0.5 * i * 2,
        mixBlendMode: "screen",
      }}
    />
  ),
});

// --- Digital / manga accents ------------------------------------------------------

const glitch: EffectFn = (ctx, i) => {
  const f = ctx.frame;
  const burst = f % 13 < 3 || f % 29 < 2; // deterministic glitch bursts
  const amp = 10 * i * 2;
  const dx = burst ? (rand(f) - 0.5) * amp * 2 : 0;
  const hue = burst ? Math.round((rand(f + 7) - 0.5) * 60) : 0;
  const slices = burst
    ? [0, 1, 2].map((k) => {
        const y = rand(f * 3 + k) * 90;
        const h = 2 + rand(f * 5 + k) * 5;
        const off = (rand(f * 7 + k) - 0.5) * amp * 3;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${y}%`,
              height: `${h}%`,
              transform: `translateX(${off}px)`,
              backgroundColor: k % 2 ? "rgba(0,255,255,0.18)" : "rgba(255,0,80,0.18)",
            }}
          />
        );
      })
    : null;
  return {
    style: {
      transform: `translateX(${dx}px)`,
      filter: hue ? `hue-rotate(${hue}deg)` : undefined,
    },
    overlay: <div style={fullCover}>{slices}</div>,
  };
};

const focusLines: EffectFn = (ctx, i) => {
  const n = 40;
  // Two alternating wedge sets flicker like hand-drawn frames.
  const phase = Math.floor(ctx.frame / 3) % 2;
  const wedges: React.ReactNode[] = [];
  for (let k = 0; k < n; k++) {
    const a = (Math.PI * 2 * (k + phase * 0.5)) / n + rand(k) * 0.08;
    const half = (0.2 + rand(k + 50) * 0.5) * (Math.PI / n);
    const rIn = 46 + rand(k + 100) * 14; // inner radius, % of half-diagonal
    const rOut = 160;
    const cx = 50;
    const cy = 50;
    const p1 = `${cx + Math.cos(a - half) * rOut},${cy + Math.sin(a - half) * rOut}`;
    const p2 = `${cx + Math.cos(a + half) * rOut},${cy + Math.sin(a + half) * rOut}`;
    const p3 = `${cx + Math.cos(a) * rIn},${cy + Math.sin(a) * rIn}`;
    wedges.push(<polygon key={k} points={`${p1} ${p2} ${p3}`} fill="#111" />);
  }
  return {
    overlay: (
      <svg
        style={{ ...fullCover, opacity: Math.min(1, 0.75 * i * 2) }}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {wedges}
      </svg>
    ),
  };
};

const sparkle: EffectFn = (ctx, i) => {
  const n = Math.round(14 * Math.max(0.5, i * 2));
  const stars: React.ReactNode[] = [];
  for (let k = 0; k < n; k++) {
    const x = rand(k * 3 + 1) * 100;
    const y = rand(k * 3 + 2) * 100;
    const size = 1 + rand(k * 3 + 3) * 2.2;
    const phase = rand(k) * Math.PI * 2;
    const tw = 0.5 + 0.5 * Math.sin((ctx.frame / ctx.fps) * Math.PI * 2 * 1.2 + phase);
    stars.push(
      <g key={k} opacity={tw} transform={`translate(${x} ${y})`}>
        <path
          d={`M0 ${-size} L${size * 0.22} ${-size * 0.22} L${size} 0 L${size * 0.22} ${
            size * 0.22
          } L0 ${size} L${-size * 0.22} ${size * 0.22} L${-size} 0 L${-size * 0.22} ${
            -size * 0.22
          } Z`}
          fill="#fff8d6"
        />
      </g>,
    );
  }
  return {
    overlay: (
      <svg style={fullCover} viewBox="0 0 100 100" preserveAspectRatio="none">
        {stars}
      </svg>
    ),
  };
};

const lightLeak: EffectFn = (ctx, i) => {
  const drift = Math.sin((ctx.frame / ctx.fps) * Math.PI * 2 * 0.25);
  return {
    overlay: (
      <div
        style={{
          ...fullCover,
          background: `radial-gradient(ellipse at ${85 + drift * 8}% ${
            12 + drift * 6
          }%, rgba(255,150,80,0.75) 0%, rgba(255,80,120,0.4) 32%, transparent 62%)`,
          opacity: Math.min(1, 0.8 * i * 2),
          mixBlendMode: "screen",
        }}
      />
    ),
  };
};

export const EFFECTS: Record<EffectType, EffectFn> = {
  zoomIn,
  zoomOut,
  punchIn,
  shake,
  flashWhite,
  flashBlack,
  vignette,
  monochrome,
  sepia,
  blur,
  dreamGlow,
  glitch,
  focusLines,
  sparkle,
  lightLeak,
};
