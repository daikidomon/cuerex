import React from "react";
import { Audio, Sequence, staticFile } from "remotion";
import { clipById, clipPathById, resolved } from "../config";
import { secToFrames, segmentMap, segSpeed } from "../timeline";

/**
 * Plays a single continuous audio track (the chosen `audioTrack`), time-warped
 * by cutData so removed regions are dropped from the audio too. Video layers are
 * muted, so this is the only audio from the sources. See docs/COMPOSE_DESIGN.md.
 *
 *   audioTrack: "main"  -> the base track's own audio (each clip's embedded
 *                          audio per segment — the narration for clip sequences)
 *               "sub"   -> the sub video's embedded audio
 *               "audio" -> an external audio file (sources.audio)
 */

function fileSrc(path: string): string {
  return path.startsWith("public/")
    ? staticFile(path.slice("public/".length))
    : staticFile(path);
}

export const AudioTrackLayer: React.FC = () => {
  const { audioTrack, sources, sync } = resolved;

  // Base track: each kept segment plays its own clip's embedded audio.
  if (audioTrack === "main") {
    return (
      <>
        {segmentMap.map((m, i) => {
          const id = m.seg.clipId ?? "main";
          // Image clips (static cards) have no audio — render silence.
          if (clipById(id)?.type === "image") return null;
          return (
            <Sequence
              key={i}
              from={secToFrames(m.editedStart)}
              durationInFrames={Math.max(1, secToFrames(m.duration))}
              name={`audio-${i}`}
            >
              <Audio
                src={fileSrc(clipPathById(id))}
                startFrom={Math.max(0, secToFrames(m.seg.sourceStart))}
                playbackRate={segSpeed(m.seg)}
              />
            </Sequence>
          );
        })}
      </>
    );
  }

  // Single source spanning the timeline (external audio, or the sub video).
  const path = audioTrack === "audio" ? sources.audio : sources.sub;
  if (!path) return null;
  const src = fileSrc(path);
  const offset = audioTrack === "audio" ? sync.audioOffsetSec : sync.subOffsetSec;

  return (
    <>
      {segmentMap.map((m, i) => (
        <Sequence
          key={i}
          from={secToFrames(m.editedStart)}
          durationInFrames={Math.max(1, secToFrames(m.duration))}
          name={`audio-${i}`}
        >
          <Audio
            src={src}
            startFrom={Math.max(0, secToFrames(m.seg.sourceStart - offset))}
            playbackRate={segSpeed(m.seg)}
          />
        </Sequence>
      ))}
    </>
  );
};
