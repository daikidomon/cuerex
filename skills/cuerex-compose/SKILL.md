---
name: cuerex-compose
description: Use for a Cuerex project whose editMode is "compose" — composite a main video (e.g. a screen recording) with a sub video as a persistent picture-in-picture, plus a single audio track. Generates src/data/compositionData.ts. Runs after /cuerex-cut. Triggers on "compose the two videos", "lay out the screen and facecam", "make the picture-in-picture".
---

# cuerex-compose

## Purpose
Produce `src/data/compositionData.ts` for the **compose** edit mode: the main
video fills the frame and the sub video sits as a persistent picture-in-picture
(pip). This Phase-1 mode makes no shot/edit judgments — it emits a single
full-duration layout. Later edit modes (screencast, vlog) replace this generator
but write the same `compositionData` contract.

Typical use: **`main` = a screen recording**, **`sub` = a performer video that
also carries the narration** (so `audioTrack` is `"sub"`). The presenter shows as
a corner pip over the screen, and their voice is the soundtrack.

## Inputs
- `project-config.json` — `editMode` must be `"compose"`; reads `sources`
  (`main`, `sub`), `modeParams.pip`, `audioTrack`.
- `src/data/cutData.ts` — to compute the edited-timeline duration.

## Steps
1. **Read `project-config.json`.** Confirm `editMode: "compose"` and that
   `sources.main` (and usually `sources.sub`) are set. Note `modeParams.pip`
   (position + widthPct) if present.

2. **Compute the edited duration.** Sum the kept segments in `src/data/cutData.ts`:
   `editedDuration = Σ (sourceEnd − sourceStart)`. (The renderer also clamps to
   the real timeline, so an over-estimate is safe — but compute it for clarity.)

3. **Write `src/data/compositionData.ts`** — one full-duration segment with the
   main full and the sub as a pip. If `sources.sub` is absent, emit main-only.
   ```ts
   import type { CompositionSegment } from "...";
   export const compositionData: CompositionSegment[] = [
     {
       id: "c1",
       start: 0,
       end: <editedDuration>,
       regions: [
         { source: "main", box: "full" },
         { source: "sub",  box: "pip", radiusPx: 12, borderPx: 2 },
       ],
     },
   ];
   ```
   conforming to:
   ```ts
   export type Slot = "main" | "sub";
   export type Box = "full" | "pip" | "leftHalf" | "rightHalf";
   export interface Region {
     source: Slot; box: Box;
     rect?: { xPct: number; yPct: number; wPct: number; hPct: number };
     fit?: "cover" | "contain"; radiusPx?: number; borderPx?: number;
   }
   export interface CompositionSegment { id: string; start: number; end: number; regions: Region[] }
   ```
   - Pip geometry (position/size) comes from `modeParams.pip` at render time —
     do **not** hard-code a `rect` unless the user wants a specific spot.
   - The pip corner should avoid the caption band: default `bottomRight` for
     16:9, `topRight` for 9:16 (the renderer already honors `theme.safeArea`).

4. **Times are edited-timeline seconds.** No source→edited mapping needed here —
   the single segment spans the whole timeline; the renderer maps back to each
   source via `cutData` and `sync` offsets.

## Output
- `src/data/compositionData.ts` (one segment: main full + sub pip).

## Notes
- This mode is intentionally judgment-free. To move the pip, change
  `project-config.json.modeParams.pip` (no re-cut needed) and re-render.
- Per-moment changes ("at 1:23 show the sub full-screen") are the job of the
  `cuerex-editor` refinement layer, not this skill.

## Next step
Run `/cuerex-subtitles` to add captions, then `/cuerex-render`.
