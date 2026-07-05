---
name: cuerex-image-gen
description: Use when the user wants to add B-roll, insert images, illustrations, or visuals to a Cuerex video, or after /cuerex-subtitles. Claude finds where images help, writes prompts, generates them with Gemini at the project aspect ratio, and places them as insertImageData.ts. Triggers on "generate images", "add b-roll/visuals/illustrations", "insert pictures".
---

# cuerex-image-gen

## Purpose
Decide where inserting an image strengthens the message, generate those images
with the Gemini script at the project's aspect ratio, and place them on the
edited timeline as `src/data/insertImageData.ts` pointing at `public/images/*`.

## Inputs
- `src/data/telopData.ts` (edited-timeline text + timing).
- `transcript_fixed.json` (fuller context for prompts).
- `project-config.json` (read `format` to drive aspect ratio).
- `${CLAUDE_PLUGIN_ROOT}/scripts/generate_images.py`.

## Steps
1. **Find image-insertion points (Claude).** Read `telopData.ts` and the
   transcript. Pick beats where a visual concretely helps: a named object,
   place, product, concept, or a comparison. Avoid over-inserting; favor moments
   with screen space and a clear subject. If a `/cuerex-watch` pack exists
   (`work/watch/<name>/`), check its grids so an inserted image doesn't cover
   important on-screen action (a held-up prop, a gesture).

2. **Build prompts (Claude).** For each chosen point write a concise, concrete
   Gemini image prompt. Assemble a batch manifest (one entry per image) with an
   `id`, the `prompt`, and the edited-timeline `start`/`end` it covers. Save it
   as `image_prompts.json`.

3. **Generate images** with format-driven aspect ratio (the script reads
   `--format` and picks the matching aspect ratio automatically — 16:9 → landscape,
   9:16 → portrait, 1:1 → square):
   ```bash
   python "${CLAUDE_PLUGIN_ROOT}/scripts/generate_images.py" \
     --batch image_prompts.json \
     --format 16:9 \
     --outdir public/images
   ```
   Output files land in `public/images/` (e.g. `public/images/img1.png`).

4. **Write `src/data/insertImageData.ts`** placing each generated file on the
   timeline, conforming to:
   ```ts
   export interface InsertImage {
     id: string; start: number; end: number; src: string; // public/images/...
     widthPct: number;        // 0..1 of composition width
     position: "center" | "top" | "bottom" | "topRight" | "bottomRight";
     animation?: TelopAnimation;
   }
   export const insertImageData: InsertImage[] = [
     { id: "img1", start: 4.2, end: 7.8, src: "images/img1.png",
       widthPct: 0.4, position: "topRight", animation: "fadeBlurFromBottom" },
     // ...
   ];
   ```
   Choose `widthPct`/`position` so images do not collide with telops, and pick an
   optional `animation` from the same `TelopAnimation` set used for telops. Times
   are edited-timeline seconds. `src` is relative to `public/`.

## Output
- `image_prompts.json`.
- Generated files in `public/images/`.
- `src/data/insertImageData.ts`.

## Next step
Optionally run `/cuerex-clip-gen` to add animated motion clips (HyperFrames)
where motion beats a still image. Otherwise run `/cuerex-se` to add sound
effects.
