import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { telopData } from "../../data/telopData";
import type { Telop } from "../contracts";
import { TELOP_TEMPLATES } from "../telop/templates";
import { getAnimationStyle, getPerCharStyle } from "../telop/animations";
import { secToFrames } from "../timeline";
import { resolved } from "../config";

const SingleTelop: React.FC<{ telop: Telop }> = ({ telop }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ctx = { frame, fps, durationInFrames };

  const Template = TELOP_TEMPLATES[telop.template];
  const containerStyle = getAnimationStyle(telop.animation, ctx);

  const perCharStyle = getPerCharStyle(telop.animation);
  const chars = Array.from(telop.text);
  const renderChar =
    perCharStyle != null
      ? (ch: string, i: number) => (
          <span style={perCharStyle(i, chars.length, ctx)}>{ch}</span>
        )
      : undefined;

  // Placement comes from the active common/style templates' theme.
  const { telopPosition, safeArea, telopY, telopMaxWidthPct } = resolved.theme;
  const isCenter = telopPosition === "center";
  const maxWidthPct =
    typeof telopMaxWidthPct === "number"
      ? Math.min(0.96, Math.max(0.5, telopMaxWidthPct))
      : 0.9;
  const absoluteY =
    typeof telopY === "number" ? Math.min(0.9, Math.max(0.1, telopY)) : null;

  if (absoluteY != null) {
    return (
      <AbsoluteFill style={{ textAlign: "center" }}>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: `${absoluteY * 100}%`,
            display: "flex",
            justifyContent: "center",
            transform: "translateY(-50%)",
          }}
        >
          <div style={{ maxWidth: `${maxWidthPct * 100}%`, ...containerStyle }}>
            <Template text={telop.text} renderChar={renderChar} />
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        // "center" keeps captions within the safe band; "lowerThird" anchors
        // them just above the bottom safe margin (away from platform UI).
        justifyContent: isCenter ? "center" : "flex-end",
        alignItems: "center",
        paddingTop: isCenter ? `${safeArea.top * 100}%` : undefined,
        paddingBottom: `${safeArea.bottom * 100}%`,
        textAlign: "center",
      }}
    >
      <div style={{ maxWidth: `${maxWidthPct * 100}%`, ...containerStyle }}>
        <Template text={telop.text} renderChar={renderChar} />
      </div>
    </AbsoluteFill>
  );
};

export const TelopLayer: React.FC = () => {
  return (
    <AbsoluteFill>
      {telopData.map((telop) => {
        const from = secToFrames(telop.start);
        const dur = Math.max(1, secToFrames(telop.end - telop.start));
        return (
          <Sequence
            key={telop.id}
            from={from}
            durationInFrames={dur}
            name={`telop-${telop.id}`}
          >
            <SingleTelop telop={telop} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
