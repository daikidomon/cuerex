import React from "react";
import { Audio, Sequence, staticFile } from "remotion";
import { bgmData } from "../../data/bgmData";
import { secToFrames } from "../timeline";

/** Looped background music tracks from bgmData. */
export const BgmLayer: React.FC = () => {
  return (
    <>
      {bgmData.map((bgm, i) => {
        const from = secToFrames(bgm.start);
        const src = bgm.src.startsWith("public/")
          ? staticFile(bgm.src.slice("public/".length))
          : staticFile(bgm.src);
        const durationInFrames =
          bgm.end !== undefined ? Math.max(1, secToFrames(bgm.end - bgm.start)) : undefined;
        const fadeInF = secToFrames(bgm.fadeIn ?? 0);
        const fadeOutF = secToFrames(bgm.fadeOut ?? 0);
        const volume =
          fadeInF > 0 || (fadeOutF > 0 && durationInFrames !== undefined)
            ? (frame: number) => {
                let v = bgm.volume;
                if (fadeInF > 0) v *= Math.min(1, Math.max(0, frame / fadeInF));
                if (fadeOutF > 0 && durationInFrames !== undefined) {
                  v *= Math.min(1, Math.max(0, (durationInFrames - frame) / fadeOutF));
                }
                return Math.max(0, Math.min(1, v));
              }
            : bgm.volume;
        return (
          <Sequence
            key={bgm.id ?? i}
            from={from}
            durationInFrames={durationInFrames}
            name={`bgm-${bgm.id ?? i}`}
          >
            <Audio src={src} volume={volume} loop />
          </Sequence>
        );
      })}
    </>
  );
};
