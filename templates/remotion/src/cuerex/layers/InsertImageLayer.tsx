import React from "react";
import {
  AbsoluteFill,
  Img,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CSSProperties } from "react";
import { insertImageData } from "../../data/insertImageData";
import type { InsertImage } from "../../data/insertImageData";
import { getAnimationStyle } from "../telop/animations";
import { secToFrames } from "../timeline";

function positionStyle(position: InsertImage["position"]): CSSProperties {
  const pad = "4%";
  switch (position) {
    case "center":
      return { justifyContent: "center", alignItems: "center" };
    case "top":
      return { justifyContent: "center", alignItems: "flex-start", paddingTop: pad };
    case "bottom":
      return { justifyContent: "center", alignItems: "flex-end", paddingBottom: pad };
    case "topRight":
      return {
        justifyContent: "flex-end",
        alignItems: "flex-start",
        padding: pad,
      };
    case "bottomRight":
      return {
        justifyContent: "flex-end",
        alignItems: "flex-end",
        padding: pad,
      };
  }
}

const SingleImage: React.FC<{ image: InsertImage }> = ({ image }) => {
  const frame = useCurrentFrame();
  const { fps, width, durationInFrames } = useVideoConfig();
  const animStyle = image.animation
    ? getAnimationStyle(image.animation, { frame, fps, durationInFrames })
    : {};
  const src = image.src.startsWith("public/")
    ? staticFile(image.src.slice("public/".length))
    : staticFile(image.src);

  return (
    <AbsoluteFill style={positionStyle(image.position)}>
      <Img
        src={src}
        style={{
          width: width * image.widthPct,
          height: "auto",
          borderRadius: 12,
          boxShadow: "0 8px 30px rgba(0,0,0,0.45)",
          ...animStyle,
        }}
      />
    </AbsoluteFill>
  );
};

export const InsertImageLayer: React.FC = () => {
  return (
    <AbsoluteFill>
      {insertImageData.map((image) => {
        const from = secToFrames(image.start);
        const dur = Math.max(1, secToFrames(image.end - image.start));
        return (
          <Sequence key={image.id} from={from} durationInFrames={dur} name={`img-${image.id}`}>
            <SingleImage image={image} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
