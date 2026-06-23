import { interpolate, spring } from "remotion";
import type { CSSProperties } from "react";
import type { TelopAnimation } from "../../data/telopData";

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

// charByChar is special: it reveals per character. The base style only
// handles the outer envelope; per-character reveal is done via the helper
// below. We still register it so the registry is exhaustive.
const charByChar: AnimationFn = (ctx) => ({ opacity: envelope(ctx) });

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
