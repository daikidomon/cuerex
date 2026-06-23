import React from "react";
import { Composition } from "remotion";
import { CuerexVideo } from "./CuerexVideo";
import { ThumbnailCard } from "./ThumbnailCard";
import { resolved } from "./cuerex/config";
import { editedDurationInFrames } from "./cuerex/timeline";

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="Cuerex"
        component={CuerexVideo}
        durationInFrames={editedDurationInFrames(resolved.fps)}
        fps={resolved.fps}
        width={resolved.width}
        height={resolved.height}
      />
      {/* Still-rendered title/thumbnail card:
          npx remotion still ThumbnailCard public/source/thumbnail.png */}
      <Composition
        id="ThumbnailCard"
        component={ThumbnailCard}
        durationInFrames={Math.max(1, resolved.fps * 3)}
        fps={resolved.fps}
        width={resolved.width}
        height={resolved.height}
      />
    </>
  );
};
