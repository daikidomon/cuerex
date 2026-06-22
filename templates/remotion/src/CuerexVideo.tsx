import React from "react";
import { AbsoluteFill } from "remotion";
import { CompositionLayer } from "./layers/CompositionLayer";
import { InsertImageLayer } from "./layers/InsertImageLayer";
import { InsertClipLayer } from "./layers/InsertClipLayer";
import { TelopLayer } from "./layers/TelopLayer";
import { SegmentTitleLayer } from "./layers/SegmentTitleLayer";
import { AudioTrackLayer } from "./layers/AudioTrackLayer";
import { BgmLayer } from "./layers/BgmLayer";
import { SeLayer } from "./layers/SeLayer";

/**
 * Layer composite, back -> front per ARCHITECTURE.md:
 *   1. CompositionLayer (sources main/sub composited per compositionData,
 *      time-warped by cutData; video muted)
 *   2. InsertImageLayer
 *   3. InsertClipLayer (HTML-generated motion clips via HyperFrames)
 *   4. TelopLayer
 *   5. SegmentTitleLayer
 *   6. AudioTrackLayer (the chosen audioTrack; main/sub/external, time-warped)
 *   7. BgmLayer (audio)
 *   8. SeLayer (audio, top)
 */
export const CuerexVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <CompositionLayer />
      <InsertImageLayer />
      <InsertClipLayer />
      <TelopLayer />
      <SegmentTitleLayer />
      <AudioTrackLayer />
      <BgmLayer />
      <SeLayer />
    </AbsoluteFill>
  );
};
