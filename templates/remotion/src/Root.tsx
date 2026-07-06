import React from "react";
import { Composition } from "remotion";
import { CuerexVideo } from "./CuerexVideo";
import { ThumbnailCard } from "./ThumbnailCard";
import {
  CatalogTelop,
  CatalogEffect,
  CatalogPattern,
} from "./catalog/CatalogSamples";
import { resolved } from "./cuerex/config";
import { editedDurationInFrames } from "./cuerex/timeline";

// Showcase clips for the sample catalog (rendered by scripts/render_catalog.py
// with --props per template/animation/effect).
const CATALOG_FPS = 30;
const CATALOG_FRAMES = 80; // ~2.7s per sample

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
      <Composition
        id="CatalogTelop"
        component={CatalogTelop}
        durationInFrames={CATALOG_FRAMES}
        fps={CATALOG_FPS}
        width={1920}
        height={1080}
        defaultProps={{
          template: "whiteBlueV2" as const,
          animation: "fadeOnly" as const,
          label: "whiteBlueV2",
          text: "テロップサンプルです",
        }}
      />
      <Composition
        id="CatalogEffect"
        component={CatalogEffect}
        durationInFrames={CATALOG_FRAMES}
        fps={CATALOG_FPS}
        width={1920}
        height={1080}
        defaultProps={{
          type: "punchIn" as const,
          label: "punchIn",
          intensity: 0.5,
        }}
      />
      <Composition
        id="CatalogPattern"
        component={CatalogPattern}
        durationInFrames={CATALOG_FRAMES * 2}
        fps={CATALOG_FPS}
        width={1920}
        height={1080}
        defaultProps={{
          label: "reaction-zoom",
          text: "えっ、まさかの結果!?",
          template: "varietyDouble" as const,
          animation: "popIn" as const,
          telopFrom: 20,
          effects: [
            { type: "punchIn" as const, from: 20, dur: 45, intensity: 0.6 },
            { type: "focusLines" as const, from: 24, dur: 50, intensity: 0.5 },
          ],
        }}
      />
    </>
  );
};
