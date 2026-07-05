---
name: cuerex-cut
description: Use when the user wants to cut/trim a Cuerex video, remove filler words, silences, retakes, or "ums", or after /cuerex-transcript-fix. Combines silero-VAD with LLM judgment to choose which source segments to keep, written as cutData.ts. Triggers on "cut the video", "remove the silences/fillers", "trim the dead air".
---

# cuerex-cut

## Purpose
Decide which parts of the source video to keep and express it as data in
`src/data/cutData.ts`. The edited timeline is the concatenation of the kept
segments — nothing is deleted from the video file.

**Why VAD + LLM together:** silero-VAD (`detect_vad.py`) reliably finds where
speech and silence are, but it cannot tell a *meaningful* pause from a filler or
a botched retake. Claude reads the corrected transcript to make those semantic
calls. Combining the two removes filler/redo/over-long silence while
intentionally **leaving short natural pauses and breathing** intact, so the cut
does not sound machine-gunned.

## Inputs
- `transcript_fixed.json` (source-time segments + words; segments carry `clipId`
  for a multi-clip project — see ARCHITECTURE.md ## Clip sequence).
- `project-config.json` (`clips`, if a multi-clip project).
- `${CLAUDE_PLUGIN_ROOT}/scripts/detect_vad.py`.
- `work/watch/<name>/` (optional) — a `/cuerex-watch` watch pack: visual
  findings (MANIFEST + grids) on the same source-second clock.

> **Flag names:** `detect_vad.py` uses `--input` and `--out` (not `--output`).

## Steps
1. **Run VAD** to get speech/silence intervals. Single source:
   ```bash
   python "${CLAUDE_PLUGIN_ROOT}/scripts/detect_vad.py" \
     --input public/source/main.mp4 --out vad.json
   ```
   For a **multi-clip** project, run VAD per clip (e.g. `--out work/vad/<id>.json`)
   so silences are detected within each clip's own clock.

2. **LLM selection (Claude, no script).** Read `transcript_fixed.json` (+ VAD).
   If a `/cuerex-watch` pack exists under `work/watch/`, read its MANIFEST and
   grids too — visual evidence settles what text alone cannot: which retake
   looks better, whether a long "silence" is actually a visual beat (a held-up
   prop, a reaction) worth keeping, and video-only cut reasons (broken framing,
   subject off-camera). If the footage is ambiguous from text and no pack
   exists, suggest running `/cuerex-watch` first.
   Identify regions to REMOVE:
   - Filler words/sounds (えー, あの, um, uh).
   - Redo/retake regions (a sentence restarted; keep the good take).
   - Long silences (trim silences longer than ~0.8s down to a natural ~0.3s
     breath; trailing dead air at clip ends can be tightened for short-form).
   Keep short natural pauses and breathing so pacing stays human.

3. **Write `src/data/cutData.ts`** as the KEPT segments, conforming to:
   ```ts
   export interface KeepSegment { clipId?: string; sourceStart: number; sourceEnd: number; reason?: string }
   export const cutData: KeepSegment[] = [
     { clipId: "001", sourceStart: 4.0, sourceEnd: 10.7, reason: "head flub trimmed" },
     { clipId: "002", sourceStart: 0.0, sourceEnd: 11.9 },
     // ...
   ];
   ```
   - **Single source:** omit `clipId` (defaults to `"main"`); `sourceStart/End`
     in ascending, non-overlapping order.
   - **Multi-clip (concatenation):** one or more segments per `clipId`; the
     **array order is the edited order** (default = `clips` order; reorder to
     re-sequence). Times are clip-local. `src/cuerex/timeline.ts` maps
     `editedToSource → {clipId, sec}` and computes `editedDuration`.
   - **Image clips (e.g. a thumbnail card):** include their segment at the right
     position (a thumbnail goes first) as `{ clipId, sourceStart: 0,
     sourceEnd: <durationSec> }`; they render silent. See `/cuerex-thumbnail`.

## Output
- `vad.json` (or `work/vad/<id>.json` per clip) at the project root.
- `src/data/cutData.ts`.

## Next step
Run `/cuerex-subtitles` to author telops on the edited timeline.
