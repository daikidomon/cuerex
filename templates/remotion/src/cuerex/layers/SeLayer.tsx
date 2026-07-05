import React from "react";
import { Audio, Sequence, staticFile } from "remotion";
import { seData } from "../../data/seData";
import { secToFrames } from "../timeline";

/** One-shot sound effects, each starting at its `at` (edited seconds). */
export const SeLayer: React.FC = () => {
  return (
    <>
      {seData.map((se) => {
        const from = secToFrames(se.at);
        const src = se.src.startsWith("public/")
          ? staticFile(se.src.slice("public/".length))
          : staticFile(se.src);
        const durationInFrames =
          se.end !== undefined ? Math.max(1, secToFrames(se.end - se.at)) : undefined;
        const base = se.volume ?? 1;
        const fadeInF = secToFrames(se.fadeIn ?? 0);
        const fadeOutF = secToFrames(se.fadeOut ?? 0);
        const volume =
          fadeInF > 0 || (fadeOutF > 0 && durationInFrames !== undefined)
            ? (frame: number) => {
                let v = base;
                if (fadeInF > 0) v *= Math.min(1, Math.max(0, frame / fadeInF));
                if (fadeOutF > 0 && durationInFrames !== undefined) {
                  v *= Math.min(1, Math.max(0, (durationInFrames - frame) / fadeOutF));
                }
                return Math.max(0, Math.min(1, v));
              }
            : base;
        return (
          <Sequence key={se.id} from={from} durationInFrames={durationInFrames} name={`se-${se.id}`}>
            <Audio src={src} volume={volume} />
          </Sequence>
        );
      })}
    </>
  );
};
