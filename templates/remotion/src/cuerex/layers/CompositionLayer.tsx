import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile } from "remotion";
import { clipById, clipPathById, resolved } from "../config";
import { compositionData } from "../../data/compositionData";
import type { Box, CompositionSegment, Region } from "../contracts";
import {
  editedDurationSec,
  editedToSource,
  secToFrames,
  segmentMap,
  segSpeed,
} from "../timeline";

/**
 * Composites the project's sources (main / sub) according to compositionData,
 * time-warped by cutData. Video is always muted here — audio is played by
 * AudioTrackLayer. An empty compositionData renders "main" full for the whole
 * timeline (legacy single-source behavior). See docs/COMPOSE_DESIGN.md.
 */

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
} // fractions of the frame (0..1)

function fileSrc(path: string): string {
  return path.startsWith("public/")
    ? staticFile(path.slice("public/".length))
    : staticFile(path);
}

/**
 * Resolve a region's source file at a given edited point. "main" is the base
 * track — the clip active at that point (from `clipId`); "sub" is the single
 * overlay source.
 */
function regionSrc(r: Region, clipId: string): string | null {
  if (r.source === "main") return fileSrc(clipPathById(clipId));
  return resolved.sources.sub ? fileSrc(resolved.sources.sub) : null;
}

/** fileTime = sourceSec − offset. Base clips use their own clock (offset 0). */
function regionOffset(r: Region): number {
  return r.source === "sub" ? resolved.sync.subOffsetSec : 0;
}

function pipRect(): Rect {
  const { position, widthPct } = resolved.composer.params.pip;
  const { safeArea } = resolved.theme;
  const margin = 0.03;
  // Height that keeps a 16:9 pip box given the frame's own aspect.
  const targetAspect = 16 / 9;
  const w = widthPct;
  const h = (w * (resolved.width / resolved.height)) / targetAspect;
  const isLeft = position === "topLeft" || position === "bottomLeft";
  const isTop = position === "topLeft" || position === "topRight";
  const topMargin = Math.max(margin, safeArea.top);
  const bottomMargin = Math.max(margin, safeArea.bottom);
  return {
    x: isLeft ? margin : 1 - margin - w,
    y: isTop ? topMargin : 1 - bottomMargin - h,
    w,
    h,
  };
}

function boxRect(box: Box): Rect {
  switch (box) {
    case "full":
      return { x: 0, y: 0, w: 1, h: 1 };
    case "leftHalf":
      return { x: 0, y: 0, w: 0.5, h: 1 };
    case "rightHalf":
      return { x: 0.5, y: 0, w: 0.5, h: 1 };
    case "pip":
      return pipRect();
  }
}

function resolveRect(r: Region): Rect {
  if (r.rect) {
    return { x: r.rect.xPct, y: r.rect.yPct, w: r.rect.wPct, h: r.rect.hPct };
  }
  return boxRect(r.box);
}

const SOLO_FALLBACK: CompositionSegment[] = [
  { id: "solo", start: 0, end: editedDurationSec, regions: [{ source: "main", box: "full" }] },
];

export const CompositionLayer: React.FC = () => {
  const segments = compositionData.length ? compositionData : SOLO_FALLBACK;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {segments.flatMap((seg) =>
        segmentMap.map((m, mi) => {
          // Intersect the layout segment (edited time) with this kept cut slice.
          const a = Math.max(seg.start, m.editedStart);
          const b = Math.min(seg.end, m.editedEnd);
          if (b <= a) return null;
          const from = secToFrames(a);
          const dur = Math.max(1, secToFrames(b - a));
          return (
            <Sequence
              key={`${seg.id}-${mi}`}
              from={from}
              durationInFrames={dur}
              name={`comp-${seg.id}-${mi}`}
            >
              {seg.regions.map((r, ri) => {
                const es = editedToSource(a); // { clipId, sec }
                const src = regionSrc(r, es.clipId);
                if (!src) return null;
                const rect = resolveRect(r);
                const isPip = r.box === "pip";
                const isImage =
                  r.source === "main" && clipById(es.clipId)?.type === "image";
                const mediaStyle = {
                  width: "100%",
                  height: "100%",
                  objectFit: r.fit ?? "cover",
                } as const;
                return (
                  <div
                    key={ri}
                    style={{
                      position: "absolute",
                      left: `${rect.x * 100}%`,
                      top: `${rect.y * 100}%`,
                      width: `${rect.w * 100}%`,
                      height: `${rect.h * 100}%`,
                      overflow: "hidden",
                      borderRadius: r.radiusPx ?? (isPip ? 12 : 0),
                      border: r.borderPx ? `${r.borderPx}px solid #ffffff` : undefined,
                      boxShadow: isPip ? "0 6px 20px rgba(0,0,0,0.5)" : undefined,
                    }}
                  >
                    {isImage ? (
                      // Static image clip (e.g. a thumbnail/title card) — no trim.
                      <Img src={src} style={mediaStyle} />
                    ) : (
                      <OffthreadVideo
                        src={src}
                        startFrom={Math.max(0, secToFrames(es.sec - regionOffset(r)))}
                        playbackRate={segSpeed(m.seg)}
                        muted
                        style={mediaStyle}
                      />
                    )}
                  </div>
                );
              })}
            </Sequence>
          );
        }),
      )}
    </AbsoluteFill>
  );
};
