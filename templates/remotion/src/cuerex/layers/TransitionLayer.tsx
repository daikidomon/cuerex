import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { clipById, clipPathById } from "../config";
import { secToFrames, segmentMap, segSpeed } from "../timeline";

/**
 * Cut-point transitions, driven by `transition` on KeepSegment (cutData):
 * segment[i].transition describes how the cut FROM segment[i-1] INTO
 * segment[i] is bridged.
 *
 *   crossfade  - outgoing clip keeps playing past its out-point for `duration`
 *                seconds, fading out over the incoming footage.
 *   dipToBlack - black overlay ramps up before the cut and down after it.
 *   dipToWhite - same with white.
 *
 * Drawn above CompositionLayer (footage) and below captions. Covers the full
 * frame, so under a PiP composition it approximates. See docs/COMPOSE_DESIGN.md.
 */

function fileSrc(path: string): string {
  return path.startsWith("public/")
    ? staticFile(path.slice("public/".length))
    : staticFile(path);
}

const CrossfadeOut: React.FC<{
  src: string;
  isImage: boolean;
  startFromFrames: number;
  durationFrames: number;
  playbackRate: number;
}> = ({ src, isImage, startFromFrames, durationFrames, playbackRate }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, durationFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const style = { width: "100%", height: "100%", objectFit: "cover", opacity } as const;
  return (
    <AbsoluteFill>
      {isImage ? (
        <Img src={src} style={style} />
      ) : (
        <OffthreadVideo
          src={src}
          startFrom={Math.max(0, startFromFrames)}
          playbackRate={playbackRate}
          muted
          style={style}
        />
      )}
    </AbsoluteFill>
  );
};

const DipOverlay: React.FC<{ color: string; boundaryFrame: number; endFrame: number }> = ({
  color,
  boundaryFrame,
  endFrame,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, boundaryFrame, endFrame], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ backgroundColor: color, opacity }} />;
};

export const TransitionLayer: React.FC = () => {
  return (
    <>
      {segmentMap.map((m, i) => {
        const transition = m.seg.transition;
        if (!transition || i === 0) return null;
        const prev = segmentMap[i - 1];
        const duration = Math.min(
          Math.max(0.1, transition.duration),
          prev.duration,
          m.duration,
        );
        const boundary = m.editedStart;

        if (transition.type === "crossfade") {
          const prevClipId = prev.seg.clipId ?? "main";
          const isImage = clipById(prevClipId)?.type === "image";
          const from = secToFrames(boundary);
          const durationFrames = Math.max(1, secToFrames(duration));
          return (
            <Sequence
              key={`tr-${i}`}
              from={from}
              durationInFrames={durationFrames}
              name={`transition-crossfade-${i}`}
            >
              <CrossfadeOut
                src={fileSrc(clipPathById(prevClipId))}
                isImage={isImage}
                startFromFrames={secToFrames(prev.seg.sourceEnd)}
                durationFrames={durationFrames}
                playbackRate={segSpeed(prev.seg)}
              />
            </Sequence>
          );
        }

        const color = transition.type === "dipToWhite" ? "#ffffff" : "#000000";
        const startSec = Math.max(0, boundary - duration / 2);
        const from = secToFrames(startSec);
        const boundaryFrame = Math.max(1, secToFrames(boundary) - from);
        const endFrame = Math.max(boundaryFrame + 1, secToFrames(boundary + duration / 2) - from);
        return (
          <Sequence
            key={`tr-${i}`}
            from={from}
            durationInFrames={endFrame}
            name={`transition-dip-${i}`}
          >
            <DipOverlay color={color} boundaryFrame={boundaryFrame} endFrame={endFrame} />
          </Sequence>
        );
      })}
    </>
  );
};
