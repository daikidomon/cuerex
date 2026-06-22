---
name: cuerex-clip-gen
description: Use when the user wants animated insert clips, motion graphics, an animated diagram/explainer, or a moving B-roll clip in a Cuerex video (not a still image), or after /cuerex-image-gen. Claude writes plain HTML/CSS/JS compositions, renders them to MP4 with HeyGen HyperFrames at the project aspect ratio, and places them as insertClipData.ts. Triggers on "add a motion clip", "animated diagram/explainer", "make it move", "generate a clip with HyperFrames".
---

# cuerex-clip-gen

## Purpose
Generate **animated insert clips** (motion graphics, animated diagrams,
explainers, intros) from plain HTML using HeyGen **HyperFrames**, then overlay
them on the edited timeline as `src/data/insertClipData.ts` pointing at
`public/clips/*.mp4`. This is the moving-picture counterpart to
`/cuerex-image-gen` (which produces still images). Use clips only where motion
adds value; otherwise prefer a still image.

Like every Cuerex step, this is data-driven: the clip MP4s are assets, and
`insertClipData.ts` tells Remotion when/where to composite them. The source video
is never touched, and clips are re-renderable.

## Why HyperFrames here (and not Remotion)
Remotion already animates telops/images and is the editing/compositing core.
HyperFrames is the right tool when you want a **standalone clip authored as raw
HTML/CSS/JS** (GSAP / Lottie / Three.js / Anime.js / CSS / WAAPI) — cheap, OSS,
and from the same ecosystem as HeyGen avatar videos. The clip is rendered to MP4,
then Remotion overlays it like any other insert.

## Prerequisites
- Node.js 22+ and FFmpeg (HyperFrames requires both).
- HyperFrames is invoked via `npx hyperframes` (no global install needed).

## Inputs
- `src/data/telopData.ts` (edited-timeline text + timing).
- `src/data/insertImageData.ts` (so clips and stills don't overlap or duplicate).
- `transcript_fixed.json` (fuller context for clip content).
- `project-config.json` (read `format` to drive clip dimensions/aspect ratio).

## Steps
1. **Find clip-insertion points (Claude).** Read `telopData.ts`,
   `insertImageData.ts`, and the transcript. Pick beats where *motion* concretely
   helps: a process/flow, a before→after, a number counting up, a sequence/steps,
   an animated logo/intro. Keep them few; never place a clip where a still already
   covers the same moment.

2. **Scaffold the HyperFrames project once.** If `clipgen/` does not yet exist in
   the project root, create it:
   ```bash
   npx hyperframes init clipgen
   ```
   This holds the HTML compositions and is separate from the Remotion project.
   Confirm the exact render flags for the installed version before rendering:
   ```bash
   npx --prefix clipgen hyperframes render --help
   ```

3. **Author one HTML composition per clip (Claude).** Write plain HTML/CSS/JS
   into `clipgen/` using HyperFrames data attributes. Set the stage size to the
   project format (16:9 → 1920×1080, 9:16 → 1080×1920, 1:1 → 1080×1080) and use
   `data-start` / `data-duration` (seconds) for timing. Example:
   ```html
   <div id="stage" data-composition-id="how-it-works"
        data-start="0" data-width="1920" data-height="1080">
     <h1 data-start="0" data-duration="5" data-track-index="0">仕組み</h1>
     <!-- GSAP/CSS/Lottie animation; attach GSAP timelines to window.__timelines -->
   </div>
   ```
   Keep each clip's duration equal to the `end - start` you plan to give it on the
   timeline. Author for a transparent or solid background as the position requires
   (fullscreen clips can be opaque; overlay clips look best on a solid card or with
   their own framing).

4. **Render each composition to MP4** with HyperFrames, then copy the output into
   the Remotion project's `public/clips/`:
   ```bash
   mkdir -p public/clips
   (cd clipgen && npx hyperframes render)
   # locate the rendered MP4 (path is version-dependent; see render --help / output dir)
   # then copy it in with a stable name:
   cp clipgen/<rendered-output>.mp4 public/clips/how-it-works.mp4
   ```
   Render one clip per insertion point; name files by clip id.

5. **Write `src/data/insertClipData.ts`** placing each clip on the edited
   timeline, conforming to:
   ```ts
   export interface InsertClip {
     id: string; start: number; end: number; src: string; // public/clips/...
     widthPct: number; // 0..1 of composition width; ignored when fullscreen
     position: "center" | "top" | "bottom" | "topRight" | "bottomRight" | "fullscreen";
     animation?: TelopAnimation; // entrance animation of the clip container
     muted?: boolean;            // default true
   }
   export const insertClipData: InsertClip[] = [
     { id: "clip1", start: 12.0, end: 17.0, src: "clips/how-it-works.mp4",
       widthPct: 1.0, position: "fullscreen", animation: "fadeOnly", muted: true },
     // ...
   ];
   ```
   Choose `widthPct`/`position` so clips don't collide with telops or inserted
   images. Times are edited-timeline seconds; `src` is relative to `public/`.
   Keep `muted: true` unless the clip carries intended audio.

## Output
- `clipgen/` HyperFrames project with one HTML composition per clip.
- Rendered MP4s in `public/clips/`.
- `src/data/insertClipData.ts`.

## Notes
- HyperFrames is deterministic (same HTML → same MP4), so re-renders are stable.
- If you only need a still visual, use `/cuerex-image-gen` instead — it's faster
  and cheaper.

## Next step
Run `/cuerex-se` to add sound effects (now also reads `insertClipData.ts` beats).
