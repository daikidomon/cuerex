import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CSSProperties } from "react";
import { insertClipData } from "../../data/insertClipData";
import type { InsertClip } from "../contracts";
import { getAnimationStyle } from "../telop/animations";
import { secToFrames } from "../timeline";

function positionStyle(position: InsertClip["position"]): CSSProperties {
  const pad = "4%";
  switch (position) {
    case "fullscreen":
    case "center":
      return { justifyContent: "center", alignItems: "center" };
    case "top":
      return { justifyContent: "center", alignItems: "flex-start", paddingTop: pad };
    case "bottom":
      return { justifyContent: "center", alignItems: "flex-end", paddingBottom: pad };
    case "topRight":
      return { justifyContent: "flex-end", alignItems: "flex-start", padding: pad };
    case "bottomRight":
      return { justifyContent: "flex-end", alignItems: "flex-end", padding: pad };
  }
}

const SingleClip: React.FC<{ clip: InsertClip }> = ({ clip }) => {
  const frame = useCurrentFrame();
  const { fps, width, durationInFrames } = useVideoConfig();
  const animStyle = clip.animation
    ? getAnimationStyle(clip.animation, { frame, fps, durationInFrames })
    : {};
  const src = clip.src.startsWith("public/")
    ? staticFile(clip.src.slice("public/".length))
    : staticFile(clip.src);
  const isFullscreen = clip.position === "fullscreen";

  return (
    <AbsoluteFill style={positionStyle(clip.position)}>
      <OffthreadVideo
        src={src}
        startFrom={secToFrames(clip.sourceStart ?? 0)}
        muted={clip.muted ?? true}
        style={{
          width: isFullscreen ? "100%" : width * clip.widthPct,
          height: isFullscreen ? "100%" : "auto",
          objectFit: isFullscreen ? "cover" : "contain",
          borderRadius: isFullscreen ? 0 : 12,
          boxShadow: isFullscreen ? "none" : "0 8px 30px rgba(0,0,0,0.45)",
          ...animStyle,
        }}
      />
    </AbsoluteFill>
  );
};

export const InsertClipLayer: React.FC = () => {
  return (
    <AbsoluteFill>
      {insertClipData.map((clip) => {
        const from = secToFrames(clip.start);
        const dur = Math.max(1, secToFrames(clip.end - clip.start));
        return (
          <Sequence key={clip.id} from={from} durationInFrames={dur} name={`clip-${clip.id}`}>
            <SingleClip clip={clip} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
