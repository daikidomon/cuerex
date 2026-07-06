import React from "react";
import type { CSSProperties } from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { segmentTitleData } from "../../data/segmentTitleData";
import type { SegmentTitle } from "../contracts";
import type { TelopAnimation } from "../contracts";
import { getAnimationStyle } from "../telop/animations";
import { baseFontSize, resolved } from "../config";
import { secToFrames } from "../timeline";

const JP_FONT =
  '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';

// Terminal/monospace stack (JP fallback for mixed JP+EN headers).
const MONO_FONT =
  '"SFMono-Regular", "SF Mono", "Menlo", "Consolas", "DejaVu Sans Mono", "Hiragino Kaku Gothic ProN", "Noto Sans JP", monospace';

const BLUE = "linear-gradient(90deg, #0d47a1 0%, #1976d2 100%)";

interface HeaderSpec {
  container: CSSProperties;
  box: CSSProperties;
  anim: TelopAnimation;
}

type SegmentTitlePosition = NonNullable<SegmentTitle["position"]>;

/**
 * Scene-header style is themed (resolved.theme.segmentHeader.style), usually
 * from the active style template and overridable per project. All styles sit
 * below the top safe area. The header spans its [start,end] (set to a whole scene for a persistent
 * "current scene" label).
 */
function headerSpec(position: SegmentTitlePosition): HeaderSpec {
  const topPct = `${resolved.theme.safeArea.top * 100}%`;
  const bottomPct = `${Math.max(resolved.theme.safeArea.bottom, 0.14) * 100}%`;
  const base: CSSProperties = {
    background: BLUE,
    color: "#ffffff",
    fontFamily: JP_FONT,
    fontWeight: 900,
    boxShadow: "0 6px 20px rgba(0,0,0,0.4)",
  };

  switch (resolved.theme.segmentHeader.style) {
    case "eraYellow":
      if (position === "bottom") {
        return {
          container: {
            justifyContent: "flex-end",
            alignItems: "center",
            paddingBottom: bottomPct,
          },
          box: {
            background: "#fff200",
            color: "#111111",
            fontFamily: JP_FONT,
            fontWeight: 900,
            fontSize: Math.round(baseFontSize * 0.56),
            minWidth: "56%",
            maxWidth: "86%",
            textAlign: "center",
            padding: "0.12em 0.8em",
            border: "3px solid #111111",
            borderRadius: 0,
            lineHeight: 1.05,
            letterSpacing: 0,
            boxShadow: "0 5px 0 rgba(0,0,0,0.42)",
          },
          anim: "fadeOnly",
        };
      }
      return {
        container: { justifyContent: "flex-start", alignItems: "stretch" },
        box: {
          background: "#fff200",
          color: "#111111",
          fontFamily: JP_FONT,
          fontWeight: 900,
          fontSize: Math.round(baseFontSize * 0.36),
          width: "100%",
          textAlign: "center",
          padding: "0.45em 0.5em 0.38em",
          lineHeight: 1.16,
          letterSpacing: 0,
          whiteSpace: "pre-line",
          borderBottom: "3px solid #111111",
          boxShadow: "0 4px 0 rgba(0,0,0,0.35)",
        },
        anim: "fadeOnly",
      };
    case "terminal":
      // Full-width black title bar at the very top, monospace ("terminal").
      return {
        container: { justifyContent: "flex-start", alignItems: "stretch" },
        box: {
          background: "#0d0d0d",
          color: "#e8e8e8",
          fontFamily: MONO_FONT,
          fontWeight: 700,
          fontSize: Math.round(resolved.height * 0.044),
          width: "100%",
          textAlign: "center",
          padding: "0.5em 0.5em",
          letterSpacing: "0.01em",
          whiteSpace: "pre-line", // honor "\n" for clean wraps
          boxShadow: "0 4px 18px rgba(0,0,0,0.35)",
        },
        anim: "fadeOnly",
      };
    case "bar":
      return {
        container: { justifyContent: "flex-start", alignItems: "stretch" },
        box: {
          ...base,
          marginTop: topPct,
          width: "100%",
          textAlign: "center",
          fontSize: Math.round(baseFontSize * 0.6),
          padding: "0.42em 0.6em",
        },
        anim: "fadeOnly",
      };
    case "chip":
      return {
        container: { justifyContent: "flex-start", alignItems: "center" },
        box: {
          ...base,
          marginTop: topPct,
          fontSize: Math.round(baseFontSize * 0.6),
          padding: "0.35em 1.1em",
          borderRadius: 999,
        },
        anim: "fadeOnly",
      };
    case "pill":
    default:
      return {
        container: { justifyContent: "flex-start", alignItems: "flex-start" },
        box: {
          ...base,
          marginTop: topPct,
          marginLeft: "4%",
          fontSize: Math.round(baseFontSize * 0.7),
          padding: "0.35em 0.9em",
          borderRadius: 8,
          borderLeft: "8px solid #ffd54f",
        },
        anim: "slideFromLeft",
      };
  }
}

const SingleTitle: React.FC<{ title: SegmentTitle; spec: HeaderSpec }> = ({
  title,
  spec,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const animStyle = getAnimationStyle(spec.anim, { frame, fps, durationInFrames });
  return (
    <AbsoluteFill style={spec.container}>
      <div style={{ ...spec.box, ...animStyle }}>{title.text}</div>
    </AbsoluteFill>
  );
};

export const SegmentTitleLayer: React.FC = () => {
  return (
    <AbsoluteFill>
      {segmentTitleData.map((title) => {
        const spec = headerSpec(title.position ?? "top");
        const from = secToFrames(title.start);
        const dur = Math.max(1, secToFrames(title.end - title.start));
        return (
          <Sequence
            key={title.id}
            from={from}
            durationInFrames={dur}
            name={`title-${title.id}`}
          >
            <SingleTitle title={title} spec={spec} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
