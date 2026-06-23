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
        return (
          <Sequence key={i} from={from} name={`bgm-${i}`}>
            <Audio src={src} volume={bgm.volume} loop />
          </Sequence>
        );
      })}
    </>
  );
};
