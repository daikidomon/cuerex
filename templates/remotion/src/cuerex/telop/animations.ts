import { interpolate, spring } from "remotion";
import type { CSSProperties } from "react";
import type { TelopAnimation } from "../contracts";

export interface AnimationContext {
  frame: number; // frame relative to the element's Sequence start
  fps: number;
  durationInFrames: number;
}

const IN = 12; // frames of intro animation
const OUT = 10; // frames of outro fade

/** Symmetric in/out fade applied on top of every animation. */
function envelope(ctx: AnimationContext): number {
  const { frame, durationInFrames } = ctx;
  const fadeIn = interpolate(frame, [0, IN], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(
    frame,
    [durationInFrames - OUT, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return Math.min(fadeIn, fadeOut);
}

function springIn(ctx: AnimationContext): number {
  return spring({
    frame: ctx.frame,
    fps: ctx.fps,
    config: { damping: 200 },
    durationInFrames: IN,
  });
}

type AnimationFn = (ctx: AnimationContext) => CSSProperties;

const none: AnimationFn = () => ({ opacity: 1 });

const fadeOnly: AnimationFn = (ctx) => ({ opacity: envelope(ctx) });

const slideIn: AnimationFn = (ctx) => {
  const p = springIn(ctx);
  const y = interpolate(p, [0, 1], [40, 0]);
  return { opacity: envelope(ctx), transform: `translateY(${y}px)` };
};

const slideFromLeft: AnimationFn = (ctx) => {
  const p = springIn(ctx);
  const x = interpolate(p, [0, 1], [-80, 0]);
  return { opacity: envelope(ctx), transform: `translateX(${x}px)` };
};

const fadeBlurFromBottom: AnimationFn = (ctx) => {
  const p = springIn(ctx);
  const y = interpolate(p, [0, 1], [50, 0]);
  const blur = interpolate(p, [0, 1], [12, 0]);
  return {
    opacity: envelope(ctx),
    transform: `translateY(${y}px)`,
    filter: `blur(${blur}px)`,
  };
};

const slideLeftFadeBlur: AnimationFn = (ctx) => {
  const p = springIn(ctx);
  const x = interpolate(p, [0, 1], [-70, 0]);
  const blur = interpolate(p, [0, 1], [10, 0]);
  return {
    opacity: envelope(ctx),
    transform: `translateX(${x}px)`,
    filter: `blur(${blur}px)`,
  };
};

const fadeFromRight: AnimationFn = (ctx) => {
  const p = springIn(ctx);
  const x = interpolate(p, [0, 1], [80, 0]);
  return { opacity: envelope(ctx), transform: `translateX(${x}px)` };
};

const fadeFromLeft: AnimationFn = (ctx) => {
  const p = springIn(ctx);
  const x = interpolate(p, [0, 1], [-80, 0]);
  return { opacity: envelope(ctx), transform: `translateX(${x}px)` };
};

// charByChar / charBounce are special: they reveal per character. The base
// style only handles the outer envelope; per-character reveal is done via the
// helpers below. We still register them so the registry is exhaustive.
const charByChar: AnimationFn = (ctx) => ({ opacity: envelope(ctx) });
const charBounce: AnimationFn = (ctx) => ({ opacity: envelope(ctx) });

/** Bouncy spring (visible overshoot) for pop-style entrances. */
function bouncySpring(ctx: AnimationContext, durationInFrames = 16): number {
  return spring({
    frame: ctx.frame,
    fps: ctx.fps,
    config: { damping: 10, stiffness: 160, mass: 0.6 },
    durationInFrames,
  });
}

// Scales up with a bounce — the variety/cute staple（ポップイン）.
const popIn: AnimationFn = (ctx) => {
  const p = bouncySpring(ctx);
  const s = interpolate(p, [0, 1], [0.3, 1]);
  return { opacity: envelope(ctx), transform: `scale(${s})` };
};

// Drops from above and lands with a bounce（落下バウンド）.
const dropIn: AnimationFn = (ctx) => {
  const p = bouncySpring(ctx, 18);
  const y = interpolate(p, [0, 1], [-140, 0]);
  return { opacity: envelope(ctx), transform: `translateY(${y}px)` };
};

// Starts oversized and snaps down hard — punchy reveals（ドン出し）.
const zoomPunch: AnimationFn = (ctx) => {
  const p = spring({
    frame: ctx.frame,
    fps: ctx.fps,
    config: { damping: 200 },
    durationInFrames: 7,
  });
  const s = interpolate(p, [0, 1], [1.7, 1]);
  const o = interpolate(ctx.frame, [0, 3], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return { opacity: Math.min(o, envelope(ctx)), transform: `scale(${s})` };
};

// Continuous small jitter for fear / anger / cold（プルプル震え）.
const shake: AnimationFn = (ctx) => {
  const f = ctx.frame;
  const x = Math.sin(f * 2.1) * 3 + Math.sin(f * 3.7) * 1.5;
  const y = Math.cos(f * 2.7) * 2;
  return { opacity: envelope(ctx), transform: `translate(${x}px, ${y}px)` };
};

// Rotates in with a slight overshoot（回転イン）.
const rotateIn: AnimationFn = (ctx) => {
  const p = bouncySpring(ctx);
  const r = interpolate(p, [0, 1], [-14, 0]);
  const s = interpolate(p, [0, 1], [0.7, 1]);
  return { opacity: envelope(ctx), transform: `rotate(${r}deg) scale(${s})` };
};

// Sharpens from a blur — cinematic titles（ブラーイン）.
const blurIn: AnimationFn = (ctx) => {
  const p = springIn(ctx);
  const blur = interpolate(p, [0, 1], [16, 0]);
  const s = interpolate(p, [0, 1], [1.06, 1]);
  return {
    opacity: envelope(ctx),
    transform: `scale(${s})`,
    filter: `blur(${blur}px)`,
  };
};

// Masked reveal left→right — news bands / titles（ワイプ表示）.
const wipeRight: AnimationFn = (ctx) => {
  const pct = interpolate(ctx.frame, [0, IN], [100, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(
    ctx.frame,
    [ctx.durationInFrames - OUT, ctx.durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return { opacity: fadeOut, clipPath: `inset(0 ${pct}% 0 0)` };
};

// Horizontal spread settles in — cinematic titles（字間トラッキング）.
const tracking: AnimationFn = (ctx) => {
  const p = springIn(ctx);
  const sx = interpolate(p, [0, 1], [1.25, 1]);
  return { opacity: envelope(ctx), transform: `scaleX(${sx})` };
};

// Continuous soft pulsing — cute emphasis（パルス）.
const pulse: AnimationFn = (ctx) => {
  const s = 1 + 0.035 * Math.sin((ctx.frame / ctx.fps) * Math.PI * 2 * 1.6);
  return { opacity: envelope(ctx), transform: `scale(${s})` };
};

export const ANIMATIONS: Record<TelopAnimation, AnimationFn> = {
  none,
  slideIn,
  fadeOnly,
  slideFromLeft,
  fadeBlurFromBottom,
  slideLeftFadeBlur,
  fadeFromRight,
  fadeFromLeft,
  charByChar,
  popIn,
  dropIn,
  zoomPunch,
  shake,
  rotateIn,
  blurIn,
  wipeRight,
  tracking,
  pulse,
  charBounce,
};

/**
 * Resolve the container CSSProperties for a given animation + context.
 */
export function getAnimationStyle(
  animation: TelopAnimation,
  ctx: AnimationContext,
): CSSProperties {
  return ANIMATIONS[animation](ctx);
}

/**
 * Per-character reveal helper for the `charByChar` animation. Returns the
 * opacity (0..1) for the character at `index` out of `total`, given the
 * current relative frame. Characters appear sequentially over the intro.
 */
export function charReveal(
  index: number,
  total: number,
  ctx: AnimationContext,
): number {
  const revealWindow = Math.max(IN, Math.min(total * 2, ctx.durationInFrames - OUT));
  const per = revealWindow / Math.max(1, total);
  const charStart = index * per;
  const inOpacity = interpolate(ctx.frame, [charStart, charStart + per], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const outOpacity = interpolate(
    ctx.frame,
    [ctx.durationInFrames - OUT, ctx.durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return Math.min(inOpacity, outOpacity);
}

export type PerCharStyleFn = (
  index: number,
  total: number,
  ctx: AnimationContext,
) => CSSProperties;

/** `charBounce`: each character hops up as it appears (cute / kids). */
export function charBounceStyle(
  index: number,
  total: number,
  ctx: AnimationContext,
): CSSProperties {
  const revealWindow = Math.max(IN, Math.min(total * 2, ctx.durationInFrames - OUT));
  const per = revealWindow / Math.max(1, total);
  const charStart = index * per;
  const p = spring({
    frame: Math.max(0, ctx.frame - charStart),
    fps: ctx.fps,
    config: { damping: 9, stiffness: 180, mass: 0.5 },
    durationInFrames: 14,
  });
  const y = interpolate(p, [0, 1], [-22, 0]);
  return {
    opacity: Math.min(charReveal(index, total, ctx), 1),
    transform: `translateY(${y}px)`,
    display: "inline-block",
  };
}

/**
 * Per-character animation dispatcher. Returns a style function when the
 * animation reveals character-by-character, otherwise null (container-level
 * animation only).
 */
export function getPerCharStyle(
  animation: TelopAnimation,
): PerCharStyleFn | null {
  if (animation === "charByChar") {
    return (i, total, ctx) => ({ opacity: charReveal(i, total, ctx) });
  }
  if (animation === "charBounce") {
    return charBounceStyle;
  }
  return null;
}
