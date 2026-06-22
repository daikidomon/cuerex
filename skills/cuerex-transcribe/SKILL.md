---
name: cuerex-transcribe
description: Use when the user wants to transcribe a video for Cuerex, or after /cuerex-init when the project is set up and needs a transcript. Produces transcript.json from the source video using local Whisper (or AssemblyAI when diarization is on). Triggers on "transcribe the video", "get the transcript", second step of the Cuerex pipeline.
---

# cuerex-transcribe

## Purpose
Generate a word-level transcript of `public/source/input.mp4` with timestamps in
**source-video seconds**. Uses faster-whisper `large-v3` locally; when
`speakerDiarization` is true in `project-config.json`, the script takes the
AssemblyAI path for speaker labels.

## Inputs
- `project-config.json` (read `language`, `whisperModel`, `speakerDiarization`,
  and `clips` if present).
- The base source(s): a single `sources.main`, or every clip in `clips` (a
  multi-clip / concatenation project — see ARCHITECTURE.md ## Clip sequence).
- `${CLAUDE_PLUGIN_ROOT}/scripts/transcribe.py` and `requirements.txt`.

> **Flag names:** the script uses `--input`, `--out`, `--lang`, `--model`
> (not `--output`/`--language`). Match argparse, not prose.

## Steps
1. Ensure python deps are installed (first run only):
   ```bash
   pip install -r "${CLAUDE_PLUGIN_ROOT}/scripts/requirements.txt"
   ```

2. Read `project-config.json` for `--lang`, `--model`, `--diarize`, and the
   source list (`clips` if present, else the single `sources.main`).

3. **Single source** — transcribe the one file:
   ```bash
   python "${CLAUDE_PLUGIN_ROOT}/scripts/transcribe.py" \
     --input public/source/main.mp4 \
     --model large-v3 --lang ja --out transcript.json
   ```
   When `speakerDiarization` is `true`, add `--diarize` (AssemblyAI path).

4. **Multi-clip (clip sequence)** — transcribe **each clip separately** (its
   audio is that clip's narration), then merge into one `transcript.json` with a
   `clipId` per segment (times stay **clip-local**):
   ```bash
   for c in 001 002 003 ...; do
     python "${CLAUDE_PLUGIN_ROOT}/scripts/transcribe.py" \
       --input public/source/$c.mp4 --model large-v3 --lang ja \
       --out work/transcripts/$c.json
   done
   ```
   Then combine: for each clip's segments, add `"clipId": "<id>"` and append into
   `transcript.json.segments` (in `clips` order). This both grounds the
   clip↔content mapping and gives `/cuerex-cut` per-clip timing.

5. Validate the output conforms to the `Transcript` contract:
   ```ts
   interface TranscriptWord { word: string; start: number; end: number }
   interface TranscriptSegment {
     id: number; clipId?: string; start: number; end: number; text: string;
     words?: TranscriptWord[];
   }
   interface Transcript {
     language: string; duration: number; segments: TranscriptSegment[];
   }
   ```
   Times are source seconds (clip-local when `clipId` is set). Confirm
   `segments` is non-empty.

## Output
- `transcript.json` at the project root (segments carry `clipId` for multi-clip).

## Next step
Run `/cuerex-transcript-fix` to correct typos and grow `typo_dict.json`.
