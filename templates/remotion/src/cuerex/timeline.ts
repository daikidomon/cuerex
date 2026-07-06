import { cutData } from "../data/cutData";
import type { KeepSegment } from "./contracts";
import { resolved } from "./config";

/**
 * The edited timeline is the concatenation of kept source segments.
 * Times in cutData are SOURCE-video seconds; telop/image/SE times are
 * authored in EDITED-timeline seconds.
 */

interface SegmentMap {
  seg: KeepSegment;
  duration: number;
  editedStart: number; // edited-timeline second where this segment begins
  editedEnd: number;
}

/** Playback rate of a segment; edited time advances source time at this rate. */
export const segSpeed = (seg: KeepSegment): number =>
  seg.speed && seg.speed > 0 ? seg.speed : 1;

function buildMap(segments: KeepSegment[]): SegmentMap[] {
  const map: SegmentMap[] = [];
  let editedCursor = 0;
  for (const seg of segments) {
    const duration = Math.max(0, (seg.sourceEnd - seg.sourceStart) / segSpeed(seg));
    map.push({
      seg,
      duration,
      editedStart: editedCursor,
      editedEnd: editedCursor + duration,
    });
    editedCursor += duration;
  }
  return map;
}

export const segmentMap: SegmentMap[] = buildMap(cutData);

/** Total length of the edited video, in seconds. */
export const editedDurationSec: number = segmentMap.reduce(
  (sum, m) => sum + m.duration,
  0,
);

/** Which clip + the second within that clip's file. */
export interface SourcePoint {
  clipId: string;
  sec: number;
}

/** Map an edited-timeline second to its clip + clip-local source second. */
export function editedToSource(t: number): SourcePoint {
  if (segmentMap.length === 0) return { clipId: "main", sec: t };
  const clamped = Math.max(0, Math.min(t, editedDurationSec));
  for (const m of segmentMap) {
    if (clamped >= m.editedStart && clamped < m.editedEnd) {
      return {
        clipId: m.seg.clipId ?? "main",
        sec: m.seg.sourceStart + (clamped - m.editedStart) * segSpeed(m.seg),
      };
    }
  }
  // At/after the end: the last frame of the last segment.
  const last = segmentMap[segmentMap.length - 1];
  return { clipId: last.seg.clipId ?? "main", sec: last.seg.sourceEnd };
}

/**
 * Map a (clip, clip-second) to edited time. Returns null when that source time
 * falls inside a cut (removed) region or belongs to a different clip.
 */
export function sourceToEdited(clipId: string, t: number): number | null {
  for (const m of segmentMap) {
    if ((m.seg.clipId ?? "main") !== clipId) continue;
    if (t >= m.seg.sourceStart && t < m.seg.sourceEnd) {
      return m.editedStart + (t - m.seg.sourceStart) / segSpeed(m.seg);
    }
  }
  return null;
}

// seconds <-> frames helpers (use project fps)
export const secToFrames = (sec: number, fps: number = resolved.fps): number =>
  Math.round(sec * fps);

export const framesToSec = (frames: number, fps: number = resolved.fps): number =>
  frames / fps;

export const editedDurationInFrames = (fps: number = resolved.fps): number =>
  Math.max(1, secToFrames(editedDurationSec, fps));
