import React from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { EffectType, TelopAnimation, TelopTemplate } from "../cuerex/contracts";
import { TELOP_TEMPLATES } from "../cuerex/telop/templates";
import { getAnimationStyle, getPerCharStyle } from "../cuerex/telop/animations";
import { EFFECTS } from "../cuerex/effects/effects";

/**
 * Self-contained showcase compositions used to render the human-browsable
 * sample catalog (MP4/GIF per template/animation/effect). They depend only on
 * the registries — no project data / source video — so they render in a fresh
 * template checkout. Driven by scripts/render_catalog.py.
 */

const ENTER_AT = 10; // frames before the sample element appears

const IdBadge: React.FC<{ label: string }> = ({ label }) => (
  <div
    style={{
      position: "absolute",
      top: 28,
      left: 32,
      fontFamily: "Menlo, Consolas, monospace",
      fontSize: 34,
      color: "rgba(255,255,255,0.85)",
      backgroundColor: "rgba(0,0,0,0.55)",
      padding: "8px 18px",
      borderRadius: 10,
      letterSpacing: 1,
    }}
  >
    {label}
  </div>
);

/** Neutral studio-like backdrop that works for light and dark telops. */
const TelopBackdrop: React.FC = () => (
  <AbsoluteFill
    style={{
      background:
        "linear-gradient(160deg, #2b3a55 0%, #3e5170 45%, #24334d 100%)",
    }}
  >
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "radial-gradient(ellipse at 50% 35%, rgba(255,255,255,0.14) 0%, transparent 60%)",
      }}
    />
  </AbsoluteFill>
);

const SampleTelop: React.FC<{
  template: TelopTemplate;
  animation: TelopAnimation;
  text: string;
}> = ({ template, animation, text }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ctx = { frame, fps, durationInFrames };
  const Template = TELOP_TEMPLATES[template];
  const containerStyle = getAnimationStyle(animation, ctx);
  const perCharStyle = getPerCharStyle(animation);
  const chars = Array.from(text);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <div style={{ maxWidth: "88%", textAlign: "center", ...containerStyle }}>
        <Template
          text={text}
          renderChar={
            perCharStyle != null
              ? (ch, i) => (
                  <span style={perCharStyle(i, chars.length, ctx)}>{ch}</span>
                )
              : undefined
          }
        />
      </div>
    </AbsoluteFill>
  );
};

export interface CatalogTelopProps extends Record<string, unknown> {
  template: TelopTemplate;
  animation: TelopAnimation;
  label: string;
  text: string;
}

/** One telop template / animation per render, entering at ENTER_AT. */
export const CatalogTelop: React.FC<CatalogTelopProps> = ({
  template,
  animation,
  label,
  text,
}) => {
  const { durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill>
      <TelopBackdrop />
      <Sequence from={ENTER_AT} durationInFrames={durationInFrames - ENTER_AT}>
        <SampleTelop template={template} animation={animation} text={text} />
      </Sequence>
      <IdBadge label={label} />
    </AbsoluteFill>
  );
};

/** Animated dummy footage so grades/zoom/shake/blur read clearly. */
const DummyFootage: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const cloudX = interpolate(frame, [0, 150], [0.1, 0.55]);
  return (
    <AbsoluteFill
      style={{ background: "linear-gradient(180deg, #7ec8ff 0%, #cfeaff 60%, #eaf6ff 100%)" }}
    >
      {/* sun */}
      <div
        style={{
          position: "absolute",
          left: "72%",
          top: "12%",
          width: height * 0.16,
          height: height * 0.16,
          borderRadius: "50%",
          background: "radial-gradient(circle, #fff4b8 0%, #ffd34d 70%)",
        }}
      />
      {/* drifting cloud */}
      <div
        style={{
          position: "absolute",
          left: `${cloudX * 100}%`,
          top: "18%",
          width: width * 0.18,
          height: height * 0.07,
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.92)",
          boxShadow: "18px -12px 0 6px rgba(255,255,255,0.85)",
        }}
      />
      {/* mountains */}
      <svg
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: "55%" }}
        viewBox="0 0 100 55"
        preserveAspectRatio="none"
      >
        <polygon points="0,55 18,18 38,55" fill="#4a7c59" />
        <polygon points="24,55 48,8 74,55" fill="#3a664a" />
        <polygon points="58,55 80,22 100,55" fill="#548a64" />
        <rect x="0" y="46" width="100" height="9" fill="#7fb069" />
      </svg>
      {/* label so color grades are obvious on skin-tone-ish + text detail */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: "8%",
          textAlign: "center",
          fontFamily: '"Hiragino Kaku Gothic ProN", sans-serif',
          fontWeight: 900,
          fontSize: height * 0.07,
          color: "#ffffff",
          textShadow: "0 3px 12px rgba(0,0,0,0.45)",
        }}
      >
        サンプル映像 SAMPLE
      </div>
    </AbsoluteFill>
  );
};

/** Per-type sample window [from, duration] so momentary effects read well. */
const EFFECT_WINDOWS: Partial<Record<EffectType, [number, number]>> = {
  flashWhite: [20, 10],
  flashBlack: [20, 10],
  punchIn: [20, 50],
  shake: [20, 35],
};

export interface CatalogEffectProps extends Record<string, unknown> {
  type: EffectType;
  label: string;
  intensity: number;
}

/** One timed effect inside a pattern recipe (frames, relative to clip start). */
export interface PatternEffect extends Record<string, unknown> {
  type: EffectType;
  from: number;
  dur: number;
  intensity?: number;
}

export interface CatalogPatternProps extends Record<string, unknown> {
  label: string;
  text: string;
  template: TelopTemplate;
  animation: TelopAnimation;
  telopFrom: number; // frame the telop appears
  effects: PatternEffect[];
}

/**
 * Pattern showcase: dummy footage + timed effects + a telop, together — used
 * to preview the edit-pattern recipes from presets/patterns.json.
 */
export const CatalogPattern: React.FC<CatalogPatternProps> = ({
  label,
  text,
  template,
  animation,
  telopFrom,
  effects,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const rendered = effects
    .map((e) => ({ e, rel: frame - e.from }))
    .filter(({ e, rel }) => rel >= 0 && rel < e.dur)
    .map(({ e, rel }) =>
      EFFECTS[e.type]({ frame: rel, fps, durationInFrames: e.dur }, e.intensity ?? 0.5),
    );

  let footage: React.ReactNode = <DummyFootage />;
  for (const r of rendered) {
    if (r.style) {
      footage = <AbsoluteFill style={r.style}>{footage}</AbsoluteFill>;
    }
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {footage}
      {rendered.map(
        (r, i) =>
          r.overlay && (
            <AbsoluteFill key={i} style={{ pointerEvents: "none" }}>
              {r.overlay}
            </AbsoluteFill>
          ),
      )}
      <Sequence from={telopFrom} durationInFrames={durationInFrames - telopFrom}>
        <SampleTelop template={template} animation={animation} text={text} />
      </Sequence>
      <IdBadge label={label} />
    </AbsoluteFill>
  );
};

export const CatalogEffect: React.FC<CatalogEffectProps> = ({
  type,
  label,
  intensity,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const [from, dur] = EFFECT_WINDOWS[type] ?? [0, durationInFrames];
  const rel = frame - from;
  const active = rel >= 0 && rel < dur;
  const r = active
    ? EFFECTS[type]({ frame: rel, fps, durationInFrames: dur }, intensity)
    : {};
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <AbsoluteFill style={r.style}>
        <DummyFootage />
      </AbsoluteFill>
      {r.overlay && (
        <AbsoluteFill style={{ pointerEvents: "none" }}>{r.overlay}</AbsoluteFill>
      )}
      <IdBadge label={label} />
    </AbsoluteFill>
  );
};
