// Kept segments in SOURCE-time order. The edited timeline is their
// concatenation. Generated/overwritten by /cuerex-cut.
//
// `clipId` names which clip (from project-config.json `clips`) the segment comes
// from; omit it for a single-source project (defaults to "main"). Segments from
// different clips concatenated in array order = a multi-clip timeline.

export interface KeepSegment {
  clipId?: string;
  sourceStart: number;
  sourceEnd: number;
  reason?: string;
}

export const cutData: KeepSegment[] = [
  { sourceStart: 0.5, sourceEnd: 6.2, reason: "オープニングの挨拶" },
  { sourceStart: 8.0, sourceEnd: 15.4, reason: "本題：要点の説明（言い淀みをカット）" },
  { sourceStart: 17.1, sourceEnd: 23.0, reason: "まとめとクロージング" },
];
