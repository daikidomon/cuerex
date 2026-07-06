> 🌐 Language: **English** | [日本語](./CLIP_TIMELINE_DESIGN.ja.md)

# Cuerex clip-sequence timeline — Design (B)

Status: **design**, not yet implemented. Scope: generalize Cuerex's base
timeline from "one source video" to an **ordered sequence of clips**, so multiple
videos can be concatenated, reordered, trimmed, replaced, and inserted — all as
data. This is the base-timeline layer; the overlay/compose (PiP) interaction is
noted but **deferred** (the user set it aside for this design).

## 1. Why B (and why not A)

Two ways to "join videos":

- **A — pre-concat with ffmpeg into one file at intake.** Bakes structure away:
  no reorder / trim / replace / insert afterward; every change re-concats. Breaks
  the data-driven philosophy.
- **B — the base timeline *is* an ordered list of clip ranges (data).** This is
  what an editor's timeline is. Reorder / trim / replace / insert are pure data
  edits, no re-encode, and `cuerex-editor` can patch them.

**B → A is trivial** (render the timeline, or `ffmpeg concat`, to get one MP4).
**A → B is impossible** (baked file loses boundaries). So B is strictly more
general and A becomes just "B's flattened output" — no separate feature needed.

## 2. Core idea: `cutData` becomes clip-aware

Today the base timeline is "one `main` file + `cutData` kept ranges." The whole
generalization is one field: **each kept segment names which clip it comes from.**
A clip **registry** maps `clipId → file`. The edited timeline is the
concatenation of `cutData` segments in array order — exactly as today, but the
segments can now come from different files.

This **subsumes** the current model: a single-source project is just one clip
(`clipId: "main"`), so nothing about existing projects changes.

## 3. Data contracts

### project-config.json — clip registry

```jsonc
{
  // ...existing fields...
  "clips": [
    { "id": "intro",  "src": "public/source/intro.mp4" },
    { "id": "demo",   "src": "public/source/demo.mp4" },
    { "id": "outro",  "src": "public/source/outro.mp4" }
  ]
}
```

- The registry only maps **id → file**. All ordering/trimming lives in `cutData`
  (a clip may appear in many segments, or none).
- **Back-compat:** no `clips` field → synthesize `[{ id: "main", src: sources.main }]`
  (and `sources.main` still falls back to legacy `sourceVideo`). So one source =
  one clip named `main`.

### src/data/cutData.ts — clip-referencing segments

```ts
export interface KeepSegment {
  clipId: string;        // which clip (registry id); defaults to "main" if omitted
  sourceStart: number;   // seconds within that clip's file
  sourceEnd: number;
  speed?: number;        // playback rate, default 1
  transition?: { type: "crossfade" | "dipToBlack" | "dipToWhite"; duration: number };
  reason?: string;
}
export const cutData: KeepSegment[]; // edited timeline = concatenation, in order
```

- **Back-compat:** existing `cutData` entries without `clipId` are treated as
  `clipId: "main"`. Old data renders unchanged.
- **Concatenate** = segments from clip A, then clip B, then clip C.
- **Reorder / trim / replace / insert** = reorder array / change `sourceStart`/
  `sourceEnd` / swap `clipId` / splice an entry.
- **Speed / transition** = set `speed` on the segment and/or `transition` on the
  segment being entered.

## 4. `timeline.ts` generalization

`editedToSource` must now return *which clip* as well as the time. Each clip has
its **own internal clock** — there is no cross-clip sync (concatenation, not
overlay), so no offsets are involved here.

```ts
interface SegmentMap {
  seg: KeepSegment;      // carries clipId
  duration: number;
  editedStart: number;
  editedEnd: number;
}
export const segmentMap: SegmentMap[];           // built from cutData, in order
export const editedDurationSec: number;          // Σ durations (unchanged)

// edited second -> the clip + the second within that clip's file
export function editedToSource(t: number): { clipId: string; sec: number };

// (clip, clip-second) -> edited second, or null if that range was cut
export function sourceToEdited(clipId: string, t: number): number | null;

// secToFrames / framesToSec / editedDurationInFrames: unchanged
```

`editedToSource` returning a `{clipId, sec}` object is the one breaking shape
change; callers (below) update accordingly.

## 5. Renderer changes

- **CompositionLayer (base track).** It already iterates `segmentMap`. For the
  base video, resolve the file per segment from the registry: `clipSrc(m.seg.clipId)`,
  trimmed from `editedToSource(a).sec`. (No sync offset — each clip's own clock.)
  Differing clip resolutions are absorbed by `objectFit: cover`; differing fps is
  handled by `OffthreadVideo` time mapping against the composition fps.
- **AudioTrackLayer.** For the base track's own audio (`audioTrack` resolving to
  the clip sequence), play each clip's embedded audio per `segmentMap` entry
  (same per-segment iteration, `clipSrc(m.seg.clipId)`). An external single
  `audio` track is unchanged (one file spanning the timeline).
- **config.ts.** Add `clips` to `ProjectConfig`; expose a normalized
  `resolved.clips` (synthesized for single-source) and a `clipSrc(id)` resolver.

## 6. Pipeline / skills ripple

The base timeline is produced by transcribe → cut, so both become clip-aware:

- **`/cuerex-init`.** Intake N clips (paths in order); rotation-bake each; write
  the `clips` registry. Single clip still allowed (= solo).
- **`/cuerex-transcribe`.** Transcribe **each clip** (clip-local times), and tag
  every transcript segment with its `clipId`. `transcript.json` segments gain a
  `clipId` field (back-compat: absent ⇒ `"main"`).
- **`/cuerex-cut`.** Emit `cutData` with `clipId` per segment. Cross-clip ordering
  is the clip registry order by default; the LLM/user can reorder.
- **`/cuerex-subtitles` etc.** Unchanged — they author on **edited** time, which
  is already clip-agnostic. (They consume `transcript_fixed.json`; times are
  mapped via `sourceToEdited(clipId, t)`.)

## 7. Editing operations this unlocks (all data-only)

| Operation | Edit |
|-----------|------|
| Concatenate | append segments from another clip |
| Reorder | reorder `cutData` entries |
| Trim a clip | change a segment's `sourceStart`/`sourceEnd` |
| Replace a clip | swap a segment's `clipId` (+ add to registry) |
| Insert | splice a segment between others |
| Remove | delete a segment |

All are exactly what `cuerex-editor` (time-coded NL patches) will drive, and each
re-render is a new `out/vN`.

## 8. Backward compatibility (hard requirement)

- No `clips` field ⇒ one clip `main` from `sources.main`/`sourceVideo`.
- `cutData` entries without `clipId` ⇒ `"main"`.
- `transcript.json` segments without `clipId` ⇒ `"main"`.
- Result: every existing single-source project renders identically with zero edits.

## 9. Out of scope (this design)

- **Overlay/compose over a clip sequence** (sub PiP, per-clip sync) — deferred;
  noted that compositionData's `main` slot will resolve to "the active base clip."
- **Per-clip common/style template or format** — one format/template set per
  project for now.
- **Gaps / black between clips** — concatenation only; no timeline gaps.

## 10. Edge cases

- **Mixed resolution/fps across clips** — `objectFit: cover` + composition-fps
  time mapping; document that wildly different aspect ratios may letterbox/crop.
- **A clip used zero times** — fine (registry entry simply unused).
- **A clip used multiple times** — fine (multiple segments, same `clipId`).
- **Audio continuity across clip joins** — each clip contributes its own audio
  for its range; a hard join can click. `transition` can smooth the video cut,
  but source audio remains cut per segment.

## 11. Implementation surface (for later)

Changed: `src/cuerex/config.ts` (`clips` + `clipSrc`/`resolved.clips`),
`src/cuerex/timeline.ts` (clip-aware `segmentMap` / `editedToSource` / `sourceToEdited`),
`src/data/cutData.ts` (KeepSegment `clipId`), `src/cuerex/layers/CompositionLayer.tsx`
& `src/cuerex/layers/AudioTrackLayer.tsx` (resolve clip per segment),
`scripts/transcribe.py` (per-clip + `clipId` tags), `skills/cuerex-transcribe`,
`skills/cuerex-cut`, `skills/cuerex-init` (multi-clip intake),
`ARCHITECTURE.md` (clip registry + clip-aware cutData/timeline).

No new files strictly required (the registry is config, the timeline is cutData).
A clip is `{ id, src }`; everything else reuses the existing data flow.

> **Note (current layout):** engine code referenced here as `src/config.ts` / `src/timeline.ts` / `src/layers/*` now lives under **`src/cuerex/`**. See ARCHITECTURE.md.
