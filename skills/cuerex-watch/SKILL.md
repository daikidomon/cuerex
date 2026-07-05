---
name: cuerex-watch
description: Use when Claude should actually look at raw source footage for a Cuerex project — understand what the material shows and gather visual evidence for cut decisions (retakes, meaningful pauses, framing problems) before /cuerex-cut. Runs watch_video.py to extract scene-aware keyframes, timestamped contact-sheet grids, and a MANIFEST Claude reads like watching the video. Triggers on "watch the source", "look at the footage", "what's in this video", "素材を見て", "動画の内容を把握して", "この動画に何が映ってる?", "カット前に映像を確認して", or between /cuerex-transcribe and /cuerex-cut.
---

# cuerex-watch

## Purpose
Give the pipeline eyes. Every other skill decides from transcript text and
audio; this one looks at the pixels. It turns each source video into a **watch
pack** — scene-aware keyframes named by source seconds, chronological 3×3
contact-sheet grids, and a `MANIFEST.txt` aligning frames with the transcript —
then Claude reads the grids like watching the footage and reports:

1. **What the material shows** — scene structure, props, framing, on-screen action.
2. **Cut-relevant findings** with timestamps — which retake looks better, which
   "silence" is actually a visual beat worth keeping, where framing breaks.

This skill writes **no `src/data/*` file**. It informs; `/cuerex-cut` decides.

## Inputs
- `project-config.json` — the source list (`clips` if present, else `sources.main`).
- `transcript_fixed.json` or `work/transcripts/<id>.json` (optional but strongly
  recommended — aligns speech with frames on the same clock).
- `${CLAUDE_PLUGIN_ROOT}/scripts/watch_video.py` (needs ffmpeg/ffprobe + Pillow).

> **Flag names:** the script uses `--input`, `--out`, `--transcript` (not
> `--output`). Match argparse, not prose.

## Steps
1. **Pick the target(s).** Single source → `sources.main`. Multi-clip project →
   one watch pack per clip (watch one clip at a time to keep the image count
   manageable).

2. **Build the watch pack.** Put the user's actual question / the cut agenda
   into `--why`; always pass `--transcript` when one exists (clip-local
   transcript for multi-clip projects):
   ```bash
   python "${CLAUDE_PLUGIN_ROOT}/scripts/watch_video.py" \
     --input public/source/main.mp4 --out work/watch/main \
     --transcript transcript_fixed.json \
     --why "spot retakes, filler pauses vs visual beats, framing problems"
   ```
   Multi-clip: `--input public/source/001.mp4 --out work/watch/001 --transcript work/transcripts/001.json`.

   Static talking-head footage rides the 1-per-second density floor and the
   dedup can flatten gesture/expression changes — if the pack comes back too
   sparse to judge takes, re-run with `--dedup 3 --interval 0.5`.

3. **Read `MANIFEST.txt` first** — duration, frame index (filename ↔ source
   second ↔ grid), and the timed text.

4. **Read every grid image in chronological order** (`grid_01.jpg`, …). This is
   the "watching". Cell labels are `MM:SS.s` source time; cross-reference each
   cell with the timed-text lines covering the same seconds.

5. **Zoom in when needed.** Any cell that matters (take comparison, framing
   check) → Read the individual `frames/tNNNN.N.jpg` (the timestamp is the
   filename). For an instant *between* keyframes, grab one directly:
   ```bash
   ffmpeg -y -v error -ss 12.7 -i public/source/main.mp4 -frames:v 1 work/watch/main/frames/t0012.7_extra.jpg
   ```

6. **Report findings** in chat, timestamped in **source seconds** (the same
   clock as `transcript_fixed.json` and `cutData.ts`; clip-local for
   multi-clip):
   - Content summary: what the footage shows, scene by scene.
   - Cut findings, e.g.
     `00:04.2–00:09.8 — first take of the intro; the 00:10.1– retake has better energy, cut the first`
     `00:13.0–00:14.5 — silent but the speaker holds up the book: a visual beat, keep it`
     `00:18.9 — subject walks out of frame; trim from here`

## Output
- `work/watch/<name>/` — `MANIFEST.txt`, `grid_NN.jpg`, `frames/tSSSS.S.jpg`
  (intermediate artifacts, not tracked by git).
- A timestamped findings report in chat for `/cuerex-cut` (and optionally
  `/cuerex-image-gen`, `/cuerex-effects`) to act on.

## Next step
Run `/cuerex-cut` — it reads these findings alongside `transcript_fixed.json`
and VAD, so take selection and pause handling are grounded in what the footage
actually shows.
