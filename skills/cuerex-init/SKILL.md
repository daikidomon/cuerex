---
name: cuerex-init
description: Use when the user wants to start a new Cuerex video-editing project, set up the Remotion project, or begin editing a raw talking-head video. This is the FIRST skill in the pipeline. Triggers on "start a new Cuerex project", "edit this video with Cuerex", "set up Cuerex".
---

# cuerex-init

## Purpose
Bootstrap a new Cuerex project: gather project parameters from the user
(hearing), copy the Remotion template into a fresh project directory, write
`project-config.json`, place the source video, and install dependencies. After
this skill the Remotion project is ready to receive data from later skills.

## Inputs
- User answers to the hearing (see Steps).
- The plugin template at `${CLAUDE_PLUGIN_ROOT}/templates/remotion/`.
- The bundled presets at `${CLAUDE_PLUGIN_ROOT}/presets/*.json`.
- The bundled edit modes at `${CLAUDE_PLUGIN_ROOT}/editmodes/*.json`.
- The user's raw source media file(s) (any path on disk).

## Steps
1. **Hearing.** List the available **edit modes** and **presets**, let the user
   pick, then collect the rest. Do not proceed until you have all of them:
   - **Edit mode** — read `${CLAUDE_PLUGIN_ROOT}/editmodes/*.json` and present
     each `label`/`description`. The mode decides the source structure:
     - `solo` — one video (talking head). `requires: [main]`.
     - `compose` — main video full-frame + sub video as a persistent pip + one
       audio track. `requires: [main]`, `optional: [sub, audio]`.
   - **Source media** — collect a path per slot the mode needs:
     - `main` (動画1) — always; e.g. a screen recording. **The base track may be
       a single video OR an ordered sequence of clips** (concatenation): if the
       user provides multiple ordered files, register them as `clips` (see
       ARCHITECTURE.md ## Clip sequence). Ask for the clip order.
     - `sub` (動画2) — for `compose`; e.g. a performer/facecam video.
     - `audio` (音声) — optional external narration track.
     - **Audio routing**: if a separate `audio` file is given → `audioTrack:"audio"`.
       Else if the **sub video carries the narration** (performer/narration cam)
       → `audioTrack:"sub"`. Else → `audioTrack:"main"`.
     - **Sync**: assume same-recorder (offsets 0). If sources were recorded
       separately and drift, ask for a manual `subOffsetSec`/`audioOffsetSec`
       (master clock = main; a slot's file time = master − offset). Auto audio
       sync is not part of this mode.
   - **Preset** — read `${CLAUDE_PLUGIN_ROOT}/presets/*.json` and present each
     `label`/`description` (e.g. `biz-youtube`, `insta-reels`, `square-feed`).
     The preset supplies the **format**, **fps**, a **theme** (caption defaults,
     font scale, position, safe areas), and **pacing** hints. The user may
     override the format afterward, but default to the preset's.
   - **Project name** — used as the output directory name.
   - **Language** — e.g. `ja`, `en` (BCP-47-ish code used by Whisper).
   - **Speaker diarization?** — yes/no. If yes, transcription uses the
     AssemblyAI path; if no, local faster-whisper.

2. **Create the project directory** next to the user's chosen location, e.g.
   `<projectName>/`, and copy the template into it:
   ```bash
   cp -R "${CLAUDE_PLUGIN_ROOT}/templates/remotion/." "<projectName>/"
   ```

3. **Write `<projectName>/project-config.json`** by merging the chosen edit mode
   and preset with the hearing answers. Copy `format`/`fps`/`theme`/`pacing`
   from the preset and `modeParams` from the edit mode; record `editMode`, the
   `sources` actually provided, `sync`, and `audioTrack`:
   ```jsonc
   {
     "projectName": "<projectName>",
     "format": "16:9",            // from preset (or user override)
     "fps": 30,
     "language": "ja",
     "editMode": "compose",       // chosen edit mode id
     "sources": {
       "main": "public/source/main.mp4",
       "sub":  "public/source/sub.mp4"   // only if provided
       // "audio": "public/source/narration.wav"  // only if an external track
     },
     "sync": { "subOffsetSec": 0, "audioOffsetSec": 0 },
     "audioTrack": "sub",         // "audio" | "sub" | "main" per the hearing
     "modeParams": { "pip": { "position": "bottomRight", "widthPct": 0.28 } },
     // For a multi-clip base track (concatenation), register the clips in order.
     // Omit for a single video. With clips, audioTrack "main" = each clip's audio.
     "clips": [
       { "id": "001", "src": "public/source/001.mp4" },
       { "id": "002", "src": "public/source/002.mp4" }
     ],
     "whisperModel": "large-v3",
     "speakerDiarization": false,
     "preset": "biz-youtube",     // chosen preset id (omit if none)
     "theme": { /* copied from the preset */ },
     "pacing": { "maxTelopChars": 30 }
   }
   ```
   `src/cuerex/config.ts` reads this file: it derives width/height from `format`,
   normalizes `sources` (legacy `sourceVideo` still accepted → `sources.main`,
   `editMode:"solo"`), folds `theme` over `DEFAULT_THEME`, and exposes the source
   model. For `solo`, use `editMode:"solo"`, a single `sources.main`, and
   `audioTrack:"main"` (omit `sub`/`audio`/`modeParams`). Omit `preset`/`theme`/
   `pacing` if no preset fits.

4. **Place the source media** under `<projectName>/public/source/` (copy, never
   move — originals must stay untouched). Use one filename per slot, matching the
   `sources` paths written above. **Rotation-bake each video** (iPhone footage
   often has `rotation=-90`) so cropping/objectFit behaves:
   ```bash
   mkdir -p "<projectName>/public/source"
   # main (e.g. screen recording) — bake rotation:
   ffmpeg -i "<mainPath>" -c:a copy "<projectName>/public/source/main.mp4"
   # sub (e.g. performer/narration cam), only for compose:
   ffmpeg -i "<subPath>"  -c:a copy "<projectName>/public/source/sub.mp4"
   # external audio, only if provided:
   cp "<audioPath>" "<projectName>/public/source/narration.wav"
   ```
   (For `solo`, place just the one video as `main.mp4`.)

   **Multi-clip base track** — bake each clip to `public/source/<id>.mp4` in
   order, matching the `clips` registry:
   ```bash
   for c in 001 002 003 ...; do
     ffmpeg -i "<clip_$c_path>" -c:v libx264 -crf 18 -preset veryfast \
       -c:a aac -b:a 192k "<projectName>/public/source/$c.mp4"
   done
   ```
   (Re-encoding bakes the rotation so vertical iPhone clips display upright.)

5. **Install dependencies**:
   ```bash
   cd "<projectName>" && npm install
   ```

6. Confirm the template scaffolding exists: `src/index.ts`, `src/Root.tsx`,
   `src/CuerexVideo.tsx`, `src/cuerex/config.ts`, `src/cuerex/timeline.ts`,
   the `src/data/` (incl. `compositionData.ts`), `src/cuerex/layers/`
   (incl. `CompositionLayer.tsx`, `AudioTrackLayer.tsx`), and
   `src/cuerex/telop/` directories, plus
   `public/{source,images,se,bgm}`. Note that `typo_dict.json` ships with the
   template as a growable asset.

## Output
- A fully scaffolded Remotion project directory.
- `<projectName>/project-config.json`.
- `<projectName>/public/source/input.mp4`.
- Installed `node_modules`.

## Next step
Run `/cuerex-transcribe` to produce `transcript.json`. (For `editMode: "compose"`,
`/cuerex-compose` runs after `/cuerex-cut` to write `compositionData.ts`; for
`solo`, no compose step is needed.) Optionally, `/cuerex-thumbnail` adds an
opening/cover card as the first (image) clip.
