import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { telopData } from "../../data/telopData";
import type { Telop } from "../../data/telopData";
import { TELOP_TEMPLATES } from "../telop/templates";
import { getAnimationStyle, charReveal } from "../telop/animations";
import { secToFrames } from "../timeline";
import { resolved } from "../config";

const SingleTelop: React.FC<{ telop: Telop }> = ({ telop }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const ctx = { frame, fps, durationInFrames };

  const Template = TELOP_TEMPLATES[telop.template];
  const containerStyle = getAnimationStyle(telop.animation, ctx);

  const isCharByChar = telop.animation === "charByChar";
  const chars = Array.from(telop.text);

  // Placement comes from the active preset's theme (../../presets/).
  const { telopPosition, safeArea } = resolved.theme;
  const isCenter = telopPosition === "center";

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
      <div style={{ maxWidth: "90%", ...containerStyle }}>
        <Template
          text={telop.text}
          renderChar={
            isCharByChar
              ? (ch, i) => (
                  <span style={{ opacity: charReveal(i, chars.length, ctx) }}>
                    {ch}
                  </span>
                )
              : undefined
          }
        />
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
