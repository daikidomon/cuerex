import React from "react";
import { AbsoluteFill } from "remotion";
import { CompositionLayer } from "./cuerex/layers/CompositionLayer";
import { TransitionLayer } from "./cuerex/layers/TransitionLayer";
import { InsertImageLayer } from "./cuerex/layers/InsertImageLayer";
import { InsertClipLayer } from "./cuerex/layers/InsertClipLayer";
import { TelopLayer } from "./cuerex/layers/TelopLayer";
import { SegmentTitleLayer } from "./cuerex/layers/SegmentTitleLayer";
import { AudioTrackLayer } from "./cuerex/layers/AudioTrackLayer";
import { BgmLayer } from "./cuerex/layers/BgmLayer";
import { SeLayer } from "./cuerex/layers/SeLayer";
import { VideoEffects } from "./cuerex/layers/EffectLayer";

/**
 * Layer composite, back -> front per ARCHITECTURE.md:
 *   1. CompositionLayer (sources main/sub composited per compositionData,
 *      time-warped by cutData; video muted)
 *   2. TransitionLayer (cut-point crossfade / dip, from KeepSegment.transition)
 *   3. InsertImageLayer
 *   4. InsertClipLayer (HTML-generated motion clips via HyperFrames)
 *   (1-4 are wrapped by VideoEffects, which applies effectData — zoom/shake/
 *    grade/overlays — to the footage stack but not to captions)
 *   5. TelopLayer
 *   6. SegmentTitleLayer
 *   7. AudioTrackLayer (the chosen audioTrack; main/sub/external, time-warped)
 *   8. BgmLayer (audio)
 *   9. SeLayer (audio, top)
 */
export const CuerexVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <VideoEffects>
        <CompositionLayer />
        <TransitionLayer />
        <InsertImageLayer />
        <InsertClipLayer />
      </VideoEffects>
      <TelopLayer />
      <SegmentTitleLayer />
      <AudioTrackLayer />
      <BgmLayer />
      <SeLayer />
    </AbsoluteFill>
  );
};
