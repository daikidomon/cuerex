import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { effectData } from "../../data/effectData";
import type { Effect } from "../contracts";
import { EFFECTS } from "../effects/effects";
import { secToFrames } from "../timeline";

/**
 * Wraps the footage layers and applies the effects active at the current
 * edited-timeline frame (from effectData). Container styles (transform /
 * filter) nest — overlapping effects compose — and overlays draw on top of
 * the footage but below captions. Children are NOT remounted per effect
 * window (no Sequence here), so videos keep playing seamlessly.
 */
export const VideoEffects: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const active = effectData
    .map((e: Effect) => {
      const from = secToFrames(e.start);
      const to = secToFrames(e.end);
      return { e, rel: frame - from, dur: Math.max(1, to - from) };
    })
    .filter(({ rel, dur }) => rel >= 0 && rel < dur);

  const rendered = active.map(({ e, rel, dur }) => ({
    key: e.id,
    ...EFFECTS[e.type]({ frame: rel, fps, durationInFrames: dur }, e.intensity ?? 0.5),
  }));

  // Nest container styles innermost-first so transforms/filters compose.
  let content: React.ReactNode = children;
  for (const r of rendered) {
    if (r.style) {
      content = (
        <AbsoluteFill key={`fx-${r.key}`} style={r.style}>
          {content}
        </AbsoluteFill>
      );
    }
  }

  return (
    <AbsoluteFill>
      {content}
      {rendered.map(
        (r) =>
          r.overlay && (
            <AbsoluteFill key={`fx-overlay-${r.key}`} style={{ pointerEvents: "none" }}>
              {r.overlay}
            </AbsoluteFill>
          ),
      )}
    </AbsoluteFill>
  );
};
