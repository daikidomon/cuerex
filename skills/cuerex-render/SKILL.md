---
name: cuerex-render
description: Use when the user wants to preview or render a Cuerex video, open Remotion Studio, export the final MP4, or after /cuerex-se. Previews the 7-layer composite and renders to MP4 at the project's format. Triggers on "render the video", "export the MP4", "preview in Studio", "make the final video".
---

# cuerex-render

## Purpose
Composite all the data produced by the previous skills into a video and export
it. Nothing about the source is re-encoded destructively — the Remotion
composition reads the data files and renders the final result.

## The layer composite (back → front)
`src/CuerexVideo.tsx` stacks, in z-order:
1. **CompositionLayer** — sources (main/sub) composited per `compositionData`,
   time-warped by `cutData` (edited frames map back to source frames via
   `src/cuerex/timeline.ts`, skipping cut regions). Video is muted — audio is separate.
   With no `compositionData` it renders `main` full (solo behavior).
2. **InsertImageLayer** — `insertImageData.ts`.
3. **InsertClipLayer** — `insertClipData.ts` (HyperFrames motion clips; optional).
4. **TelopLayer** — `telopData.ts` (templates from `src/cuerex/telop/templates.tsx`,
   animations from `src/cuerex/telop/animations.ts`).
5. **SegmentTitleLayer** — `segmentTitleData.ts`.
6. **AudioTrackLayer** — the chosen `audioTrack` (external `audio` / `sub` /
   `main`), time-warped by `cutData`.
7. **BgmLayer** — `bgmData.ts` (audio).
8. **SeLayer** — `seData.ts` (audio, top).

## Format switching
`src/cuerex/config.ts` reads `project-config.json.format` and sets the composition
dimensions: `16:9` → 1920x1080, `9:16` → 1080x1920, `1:1` → 1080x1080, at
`fps` (default 30). The same data renders to any format; layout/font sizes derive
from it.

## Inputs
- All data files in `src/data/` and the project's `project-config.json`.

## Steps
1. **Preview in Remotion Studio:**
   ```bash
   npm run dev
   ```
   Open the studio, scrub the timeline, and verify cuts, telops, images, and SE
   line up. Iterate by re-running earlier skills (each just rewrites a data file).

2. **Render the final MP4 (versioned).** Each render is kept as its own
   sequential version (`v1`, `v2`, ...) so previous exports are never
   overwritten and every MP4 stays paired with the data that produced it.
   `version_output.py` reserves the next `out/vN/` slot, snapshots the current
   data files into it, and prints the target MP4 path; render into that path:
   ```bash
   OUT=$(python "${CLAUDE_PLUGIN_ROOT}/scripts/version_output.py")
   npx remotion render <CompositionId> "$OUT"
   ```
   This writes `out/vN/final_vN.mp4` plus an `out/vN/` snapshot of the data at
   render time (`data/*.ts`, `project-config.json`, `transcript_fixed.json`)
   and an `out/vN/manifest.json`. The composition renders at the format/fps from
   `project-config.json`. (The snapshot is taken just before rendering, so it
   reflects exactly what the MP4 contains.)

3. **Final manual check.** Watch the exported MP4 end-to-end before delivery:
   confirm pacing/breathing, telop readability and timing, image placement vs.
   telops, SE levels, and that no cut clipped a word. If anything is off, re-run
   the relevant skill (e.g. `/cuerex-cut`, `/cuerex-subtitles`) and
   re-render — a new version is created, the source video is never touched, and
   the previous version stays available for comparison.

## Output
- Versioned render directory `out/vN/`:
  - `final_vN.mp4` — the exported video.
  - `data/*.ts`, `project-config.json`, `transcript_fixed.json` — snapshot of
    the edit state that produced this MP4.
  - `manifest.json` — version number, timestamp, and snapshotted files.

## Next step
Pipeline complete. Re-run any earlier skill to revise and re-render.
