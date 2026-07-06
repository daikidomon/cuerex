---
name: cuerex-compose
description: Use for a Cuerex project whose editMode is "compose" — generate src/data/compositionData.ts from a Composer template. Composer is the abstract multi-source layout engine; templates such as fixed-pip, dualcam-basic, screencast, vlog, or interview decide the first-draft layout. Runs after /cuerex-cut. Triggers on "compose the videos", "lay out the cameras", "make the picture-in-picture", "dual cam", "vlog layout".
---

# cuerex-compose

## Purpose
Produce `src/data/compositionData.ts` for the **compose** edit mode.

`compose` is the **Composer core**: it knows how multiple synchronized sources
are placed over time. Specific editorial behavior is selected by
`project-config.json.composer.template`, not by creating a new edit mode for
every use case.

Typical templates:
- `fixed-pip` — main full-frame, sub as persistent picture-in-picture.
- `dualcam-basic` — main camera stays primary; sub can be shown as pip,
  full-screen, split-screen, or hidden in selected intervals.
- `screencast` — screen/main plus presenter/sub.
- `vlog` — a concrete Composer template for vlog-style A/B camera or context
  cutaways; it is not a core engine feature.
- `interview` — alternating or split source layouts for interview-like footage.

## Inputs
- `project-config.json` — `editMode` must be `"compose"`; reads `sources`
  (`main`, `sub`), `composer.template`, `composer.params.pip`,
  legacy `modeParams.pip`, and `audioTrack`.
- `src/data/cutData.ts` — to compute the edited-timeline duration.

## Steps
1. **Read `project-config.json`.** Confirm `editMode: "compose"` and that
   `sources.main` (and usually `sources.sub`) are set.
   - Resolve the template from `composer.template`; default to `fixed-pip`.
   - Resolve pip settings from `composer.params.pip`, falling back to legacy
     `modeParams.pip`.

2. **Compute the edited duration.** Sum the kept segments in `src/data/cutData.ts`:
   `editedDuration = Σ (sourceEnd − sourceStart)`. (The renderer also clamps to
   the real timeline, so an over-estimate is safe — but compute it for clarity.)

3. **Choose the Composer template behavior.**
   - `fixed-pip`: emit one full-duration segment with main full + sub pip.
   - `dualcam-basic`: if the user supplied camera-switch timing, emit multiple
     segments (`main` full, `sub` pip, `sub` full, split, or main-only). If not,
     start with the same safe default as `fixed-pip`.
   - `screencast`, `vlog`, `interview`: treat these as first-draft templates
     over the same contract. Use any user-provided timing or editing intent; if
     none exists, fall back to a conservative fixed-pip draft.
   - If `sources.sub` is absent, emit main-only regardless of template.

4. **Write `src/data/compositionData.ts`** conforming to the shared Composer
   contract. Example for `fixed-pip`:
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
   - Pip geometry (position/size) comes from `composer.params.pip` at render
     time. Legacy `modeParams.pip` is also accepted; do **not** hard-code a
     `rect` unless the user wants a specific spot.
   - The pip corner should avoid the caption band: default `bottomRight` for
     16:9, `topRight` for 9:16 (the renderer already honors `theme.safeArea`).
   - For template-specific sections, represent each change as another
     `CompositionSegment`; do not add a new renderer branch unless the existing
     contract cannot express the layout.

5. **Times are edited-timeline seconds.** No source→edited mapping needed here —
   the single segment spans the whole timeline; the renderer maps back to each
   source via `cutData` and `sync` offsets.

## Output
- `src/data/compositionData.ts` (one or more Composer layout segments).

## Notes
- Composer templates are editorial recipes, not separate edit modes. Do not add
  `editMode: "vlog"` or `editMode: "dualcam"` for these; use
  `editMode: "compose"` plus `composer.template`.
- To move the pip globally, change `project-config.json.composer.params.pip`
  (or legacy `modeParams.pip`) and re-render.
- Per-moment refinements ("at 1:23 show the sub full-screen") should be
  expressed as additional `compositionData` segments and can later be patched by
  the editor layer.

## Next step
Run `/cuerex-subtitles` to add captions, then `/cuerex-render`.
