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
        return (
          <Sequence key={se.id} from={from} name={`se-${se.id}`}>
            <Audio src={src} volume={se.volume ?? 1} />
          </Sequence>
        );
      })}
    </>
  );
};
