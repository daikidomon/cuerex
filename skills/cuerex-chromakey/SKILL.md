---
name: cuerex-chromakey
description: Use when the user has a green-screen (chroma-key) video and wants the green removed and the subject composited over a background video, producing a clip MP4 for a Cuerex timeline. Claude runs scripts/chromakey.py (ffmpeg) to key the foreground over the background, then places the result as insertClipData.ts. Triggers on "chroma key", "green screen", "グリーンバックを抜く/合成", "remove the green and put this behind it", "key this over that video".
---

# cuerex-chromakey

## Purpose
Composite a **green-screen foreground** over a **background video**
into a single clip MP4 by chroma-keying out the green, then overlay it on the
edited timeline as `src/data/insertClipData.ts` pointing at `public/clips/*.mp4`.

This is a sibling of `/cuerex-clip-gen`: both produce a moving insert clip and
register it the same way (`public/clips/*.mp4` + `insertClipData.ts`). The
difference is the **input and tool** — chroma-key takes two existing real
videos and composites them with **ffmpeg** (no HTML, no HyperFrames). The source
videos are never mutated; the keyed clip is a re-renderable asset.

Use this when you already have green-screen footage. To *generate* motion
graphics from HTML instead, use `/cuerex-clip-gen`; for a still visual, use
`/cuerex-image-gen`.

## Prerequisites
- `ffmpeg` and `ffprobe` on `PATH` (`brew install ffmpeg`).
- A green-screen foreground video and a background video.

## Inputs
- The green-screen foreground video (the subject in front of green).
- The background video to show behind the subject.
- `project-config.json` — read `format` to confirm the intended aspect ratio.
- `src/data/telopData.ts` / `insertImageData.ts` (optional) — to choose
  insertion points that don't collide with existing telops/stills.

## Steps
1. **Produce the keyed clip MP4 (Claude).** Run the helper, which keys the
   foreground over the background and writes one MP4 into `public/clips/`:
   ```bash
   python scripts/chromakey.py \
       --fg path/to/green.mov \
       --bg path/to/background.mp4 \
       --out public/clips/keyed.mp4
   ```
   The foreground drives the output: the result inherits the foreground's
   **display dimensions** (rotation metadata is honored — a -90° portrait phone
   clip yields an upright 1080×1920) and **duration**. The background is scaled
   to cover (center-crop) and looped if it is shorter than the foreground.

2. **Tune the key if needed (Claude).** Defaults work for a typical cloth green.
   `--color auto` samples the actual backdrop color (e.g. `0x8DD348`), so a
   non-pure green still keys cleanly. Two cleanup stages run by default and fix
   the most common quality problems:
   - **spill suppression** neutralizes the green/blue fringe the backdrop bounces
     onto hair edges by clamping the backdrop channel to the max of the other
     two. It only touches pixels where that channel is *excess*, so it **does not
     redden the skin** (red-dominant) or shift the shirt (blue-dominant) — unlike
     a plain `despill=type=green`, which tints the whole face red;
   - **matte solidification** pushes a spill-tinted subject interior back to
     fully opaque, so the **face doesn't go semi-transparent** over a bright
     background.

   Verify by extracting a frame and looking at it. To diagnose transparency,
   inspect the alpha matte — the subject should be solid white, the backdrop
   solid black; a **gray face means it is partly keyed (see-through)**:
   ```bash
   ffmpeg -y -v error -ss 2 -i public/clips/keyed.mp4 -frames:v 1 /tmp/k.png
   # alpha matte of the key only (subject=white, backdrop=black):
   ffmpeg -y -v error -ss 2 -i green.mov \
     -vf "chromakey=0x8DD348:0.09:0.04,format=yuva420p,alphaextract" -frames:v 1 /tmp/matte.png
   ```

   | Flag | Default | Notes |
   |------|---------|-------|
   | `--color` | `auto` | `auto` samples the backdrop; or `green`/`blue`/`0xRRGGBB` |
   | `--similarity` | `0.09` | 0..1. ↑ removes more green; ↓ if the subject erodes |
   | `--blend` | `0.04` | 0..1. ↑ softens the matte edge |
   | `--despill` | `1.0` | 0..1 spill suppression. ↓ if fringe is gone but you want it gentler; 0 disables |
   | `--no-solidify` | off | disables matte solidification (re-enables see-through risk) |
   | `--solidify-floor` | `45` | alpha ≤ this becomes transparent (↑ kills leftover backdrop specks) |
   | `--solidify-gain` | `7` | slope pushing the interior to opaque |
   | `--bg-start` | `0` | start offset (seconds) into the background |
   | `--audio` | `fg` | which track to keep: `fg` / `bg` / `none` |

   Tuning guide for **see-through subject**: keep solidify on (default); if it
   persists, lower `--similarity` (protect the subject), then raise
   `--solidify-gain`. For **leftover backdrop specks**, raise `--solidify-floor`.
   For a **red/discolored face**: the default limiter avoids this; if you see it,
   make sure you are *not* passing a raw `despill` chain — the built-in
   `--despill` won't redden skin, but lowering it further softens spill removal.
   For **green left on hair edges**, raise `--despill` toward `1.0` (the max).
   Only the first audio stream of each input is taken, so extra/broken phone
   tracks are ignored.

3. **Write `src/data/insertClipData.ts`** placing the keyed clip on the edited
   timeline, conforming to the same `InsertClip` contract as `/cuerex-clip-gen`:
   ```ts
   export interface InsertClip {
     id: string; start: number; end: number; src: string; // public/clips/...
     widthPct: number; // 0..1 of composition width; ignored when fullscreen
     position: "center" | "top" | "bottom" | "topRight" | "bottomRight" | "fullscreen";
     animation?: TelopAnimation; // entrance animation of the clip container
     muted?: boolean;            // default true
   }
   export const insertClipData: InsertClip[] = [
     { id: "ck1", start: 8.0, end: 12.5, src: "clips/keyed.mp4",
       widthPct: 1.0, position: "fullscreen", animation: "fadeOnly", muted: false },
     // ...
   ];
   ```
   Times are edited-timeline seconds; `src` is relative to `public/`. Set
   `muted: false` only if the clip carries intended audio (with `--audio fg`).
   This file is shared with `/cuerex-clip-gen`; if it already exists, **append**
   your entries rather than overwriting.

## Output
- One keyed clip MP4 in `public/clips/`.
- `src/data/insertClipData.ts` (created or appended).

## Notes
- `chromakey.py` is deterministic (same inputs/flags → same MP4), so re-renders
  are stable.

## Next step
Run `/cuerex-se` to add sound effects, then `/cuerex-render`.
