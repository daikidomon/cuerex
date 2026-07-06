> 🌐 Language: **English** | [日本語](./README.ja.md)

# Cuerex helper scripts

Python helpers invoked by the Cuerex skills (via Bash) to produce the data
files consumed by the Remotion project. They never mutate the source video —
they only emit JSON. See `../ARCHITECTURE.md` for the full data contract.

## Setup

```bash
# From the repository root:
python -m pip install -r requirements.txt

# Or from this scripts directory:
python -m pip install -r requirements.txt
```

Requires **Python 3.10+**.

### System dependency: ffmpeg

`detect_vad.py` (and Whisper's audio decoding in `transcribe.py`) need
`ffmpeg` on your `PATH`.

```bash
# macOS
brew install ffmpeg
# Debian/Ubuntu
sudo apt-get install ffmpeg
```

### Environment variables

| Variable | Used by | Purpose |
|----------|---------|---------|
| `ASSEMBLYAI_API_KEY` | `transcribe.py --diarize` | AssemblyAI speaker diarization |
| `GEMINI_API_KEY` or `GOOGLE_API_KEY` | `generate_images.py` | Gemini image generation |

Local transcription (`transcribe.py` without `--diarize`) and `detect_vad.py`
need no API keys.

---

## Scripts

### `transcribe.py` — speech → `transcript.json`

Local faster-whisper by default; AssemblyAI for diarization.

```bash
python transcribe.py --input public/source/input.mp4 \
    --out transcript.json --model large-v3 [--lang ja] [--diarize]
```

| Flag | Default | Notes |
|------|---------|-------|
| `--input` | — | Video/audio file (required) |
| `--out` | — | Output `transcript.json` (required) |
| `--model` | `large-v3` | faster-whisper model name |
| `--lang` | `ja` | Language code |
| `--device` | `auto` | `auto` / `cpu` / `cuda` |
| `--compute-type` | `auto` | e.g. `int8`, `float16`, `float32` |
| `--diarize` | off | Use AssemblyAI; adds `speaker` per segment |

Emits the `Transcript` schema: `{ language, duration, segments[] }` with
per-segment `id/start/end/text/words[]`. Word timestamps are always on. Times
are source-video seconds.

### `detect_vad.py` — speech/silence → `vad.json`

Silero VAD (via the `silero-vad` pip package, falling back to
`torch.hub` `snakers4/silero-vad`). Audio is extracted to 16 kHz mono WAV with
ffmpeg first.

```bash
python detect_vad.py --input public/source/input.mp4 --out vad.json \
    [--threshold 0.5] [--min-silence 0.4] [--min-speech 0.25]
```

Emits `{ "duration": float, "speech": [{start,end}], "silence": [{start,end}] }`
in seconds. `silence` is the complement of `speech` over `[0, duration]`.
Consumed by the cut skill.

### `fix_transcript.py` — apply & grow the typo dictionary (stdlib only)

**Fix mode** — apply `typo_dict.json` (wrong→right) across every segment text
and per-word text, write `transcript_fixed.json`, and append each replacement
to `transcript_corrections.json`:

```bash
python fix_transcript.py --in transcript.json --dict typo_dict.json \
    --out transcript_fixed.json --log transcript_corrections.json
```

Each applied replacement is appended as
`{from,to,reason:"dictionary",source:"dict",at:<ISO8601>}`. The log is created
if missing and existing entries are preserved.

**Learn mode** — merge LLM-found fixes into the dictionary so it grows. Input
is a JSON array of `{from,to}` (e.g. written by Claude):

```bash
python fix_transcript.py --dict typo_dict.json --learn corrections_to_add.json
```

Prints how many entries were added/updated. No external dependencies.

### `watch_video.py` — watch pack: keyframes + grids + MANIFEST (ffmpeg + Pillow)

Turn a source video into a **watch pack** so Claude can look at the footage:
scene-aware keyframes named by source seconds (`frames/t0012.4.jpg` = 12.4s),
chronological 3×3 contact-sheet grids with `MM:SS.s` cell labels, and a
`MANIFEST.txt` that inlines an existing Cuerex transcript as timed text. Used
by `/cuerex-watch` before `/cuerex-cut`. Needs `ffmpeg`/`ffprobe` on `PATH` and
Pillow; no API keys. Frame extraction/dedup/grid approach adapted from
[claude-real-video](https://github.com/HUANGCHIHHUNGLeo/claude-real-video) (MIT).

```bash
python watch_video.py --input public/source/main.mp4 --out work/watch/main \
    --transcript transcript_fixed.json --why "spot retakes and visual beats"
```

| Flag | Default | Notes |
|------|---------|-------|
| `--input` | — | Video file to watch (required) |
| `--out` | — | Watch-pack output directory (required; created) |
| `--why` | — | Viewing lens, written at the top of MANIFEST.txt |
| `--transcript` | — | Cuerex `Transcript` JSON inlined as `[MM:SS-MM:SS] text` lines |
| `--scene` | `0.30` | ffmpeg scene-change threshold 0..1 (↓ keeps more frames) |
| `--interval` | `1.0` | Density floor: guarantee ≥1 frame every N seconds |
| `--max-frames` | `60` | Cap after dedup (uniform thinning across the timeline) |
| `--dedup` | `8` | Min % pixel change vs the last 4 kept frames to count as new |
| `--width` | `640` | Scale the frame's **long** side to this (portrait-safe) |
| `--grid` | `3x3` | Contact-sheet layout COLSxROWS |
| `--cell` | `480` | Grid cell bounding box in px (either orientation fits) |

One chronological ffmpeg pass keeps a frame on every scene change OR at the
density-floor cadence; `showinfo` reports each kept frame's `pts_time` so
filenames map back to source seconds (falls back to index names with a warning
if parsing fails). Dedup is a real pixel diff (16×16 RGB downscale) against a
sliding window of the last 4 kept frames. For static talking-head footage where
the pack comes back too sparse, use `--dedup 3 --interval 0.5`. Progress goes
to stderr; stdout is one JSON object (`manifest`, `grids`, `framesDir`,
`frameCount`, `duration`).

### `generate_images.py` — Gemini image generation

```bash
python generate_images.py --prompt "..." --out public/images/foo.png --format 16:9
```

`--format` maps to the API aspect ratio (`16:9`, `9:16`, `1:1`). Batch mode:

```bash
python generate_images.py --batch jobs.json --format 9:16
# jobs.json: [{"prompt":"...","out":"public/images/x.png"}, ...]
# a per-job "format" overrides the CLI --format
```

Image bytes are written to the `out` path. Override the model with `--model`
(default `gemini-2.5-flash-image`).

### `chromakey.py` — green-screen composite → clip MP4 (ffmpeg)

Chroma-key a green-screen foreground over a background video into one clip MP4
for `public/clips/`. Used by `/cuerex-chromakey`. Needs `ffmpeg` and `ffprobe`
on `PATH`; no API keys.

```bash
python chromakey.py --fg green.mov --bg background.mp4 \
    --out public/clips/keyed.mp4
```

The foreground drives the output: the result inherits the foreground's
**display** dimensions (rotation metadata is honored, so a -90° portrait phone
clip yields an upright 1080×1920) and duration. The background is scaled to
cover (center-crop) and looped if shorter than the foreground.

| Flag | Default | Notes |
|------|---------|-------|
| `--fg` | — | Foreground green-screen video (required) |
| `--bg` | — | Background video behind the key (required) |
| `--out` | — | Output MP4 path (required) |
| `--color` | `auto` | `auto` samples the backdrop; or `green`/`blue`/`0xRRGGBB` |
| `--similarity` | `0.09` | 0..1. ↑ removes more green; ↓ if the subject erodes |
| `--blend` | `0.04` | 0..1. ↑ softens the matte edge |
| `--despill` | `1.0` | 0..1 spill suppression (clamp backdrop channel); 0 disables |
| `--no-solidify` | off | Disable matte solidification (see below) |
| `--solidify-floor` | `45` | Alpha ≤ this → transparent (↑ kills leftover specks) |
| `--solidify-gain` | `7` | Slope pushing the subject interior to opaque |
| `--bg-start` | `0` | Start offset (seconds) into the background |
| `--audio` | `fg` | Which audio track to keep: `fg` / `bg` / `none` |

`--color auto` samples the top-left backdrop patch, so a non-pure cloth green
(e.g. `0x8DD348`) still keys cleanly. **Spill suppression** and **matte
solidification** run by default. Spill suppression clamps the backdrop channel
(green/blue) to the max of the other two, so it neutralizes the fringe the
backdrop bounces onto hair edges *without* reddening skin (red-dominant) or
shifting a blue shirt — a plain `despill=type=green` would tint the whole face.
Solidification forces the subject interior back to fully opaque so a spill-tinted
face does not go **semi-transparent** over a bright background. If a see-through
subject persists, lower `--similarity` then raise `--solidify-gain`; for green
left on hair edges, raise `--despill` toward 1.0. Only the first audio stream of
each input is taken, so extra/broken phone tracks are ignored. Progress goes to
stderr.

### `version_output.py` — versioned render slots (stdlib only)

Reserve the next sequential output version (`v1`, `v2`, ...), snapshot the
current data files into it, and print the target MP4 path so the render skill
can render into it without overwriting previous exports:

```bash
OUT=$(python version_output.py)        # e.g. prints out/v3/final_v3.mp4
npx remotion render <CompositionId> "$OUT"
```

It creates `out/vN/` containing `data/*.ts` + `data/*.json`, `project-config.json`,
`transcript_fixed.json` (if present), and a `manifest.json` (version, timestamp,
snapshotted files). The version number is the highest existing `out/vN/` + 1.
Use `--project DIR` to point at a project root other than the cwd, or `--out
DIR` to change the output directory. Progress goes to stderr; only the MP4 path
is printed to stdout. No external dependencies.

### `edit_ops.py` — dry-run/apply edit operations (stdlib only)

Validate, preview, and apply `.cuerex/edit-ops.json`.
Phase 3 supports `update_telop` dry-run/apply against
`src/data/telopData.json`, plus `add_se` dry-run validation. Dry-run never
writes files; apply writes only after the same validation passes.

```bash
python scripts/edit_ops.py dry-run .cuerex/edit-ops.json --project .
python scripts/edit_ops.py apply .cuerex/edit-ops.json --project .
```

Example op:

```json
[
  {
    "id": "op_001",
    "type": "update_telop",
    "targetId": "t12",
    "patch": { "template": "red", "animation": "charByChar" },
    "reason": "Make this telop more emphatic"
  }
]
```

Example SE dry-run op:

```json
[
  {
    "id": "op_se_001",
    "type": "add_se",
    "at": 5.7,
    "src": "se/pop.mp3",
    "volume": 0.72,
    "reason": "Punctuate the punchline"
  }
]
```

Both dry-run and apply print a semantic diff:

```text
01. update_telop t12
    before: 00:00:14.860 - 00:00:16.720 "..."
    after : 00:00:14.860 - 00:00:16.720 "..."
    template  'cruelNavy' -> 'red'
    animation 'fadeOnly' -> 'charByChar'

Files that would change:
  - src/data/telopData.json

No files were written.
```

`add_se` dry-run prints the intended sound effect insertion:

```text
01. add_se op_se_001
    reason: Punctuate the punchline
    at      00:00:05.700
    src     'se/pop.mp3'
    volume  0.72
    apply   not supported in Phase 3

Files that would change:
  - src/data/seData.ts
```

Validation checks include target id existence, allowed telop template/animation
values, non-negative times, and `end > start`. `add_se` additionally checks
`src/data/seData.ts` presence, relative asset paths under `public/`, allowed
audio extensions, asset existence such as `public/se/pop.mp3`, and volume
range `0..1`. Unsupported op types fail in Phase 3 instead of being ignored.
`apply` writes `src/data/telopData.json` atomically and does nothing when
validation fails, the patch is a no-op, or the op type is dry-run only.

### `merge_templates.py` — common/style template merger (stdlib only)

Merge a platform common template and a content style template into the config
fields that belong in `project-config.json`:

```bash
python scripts/merge_templates.py --common youtube-shorts --style variety-skit
python scripts/merge_templates.py --common youtube-shorts --style variety-skit \
  --config path/to/project-config.json --write
```

The script deep-merges `theme` and `pacing`, records `commonTemplate` and
`styleTemplate`, and preserves unrelated project fields when `--config --write`
is used.

### `render_catalog.py` — telop/effect sample catalog (stdlib only)

Renders one short MP4 per telop template (28), telop animation (19), video
effect (15), and edit-pattern recipe (39, from `presets/patterns.json`) via the
CatalogTelop / CatalogEffect / CatalogPattern compositions, converts
representative clips to GIF (ffmpeg), and writes a browsable gallery
`catalog/index.html`. Output is gitignored — regenerate any time; upload only
`catalog/` to R2/Pages for a public gallery. Catalog doc:
`docs/TELOP_EFFECT_CATALOG.md`.

```bash
python3 scripts/render_catalog.py                 # everything (99 clips)
python3 scripts/render_catalog.py --index-only    # rewrite HTML without rendering
python3 scripts/render_catalog.py --only pattern  # just the pattern recipes
python3 scripts/render_catalog.py --only effect   # one category
python3 scripts/render_catalog.py --skip-gif      # MP4 only
```

### `check_boundary.py` — engine/template separation guard (stdlib only)

Enforce the boundary in ARCHITECTURE.md ("Separation: generic engine vs project
surface"). Run from the plugin repo root before committing:

```bash
python scripts/check_boundary.py        # exit 0 = pass, 1 = violation
```

Fails if (a) any file under `templates/remotion/src/cuerex/**` imports a *type*
from the project-data zone (`import type … from ".../data/…"`) — the engine must
take contracts from `src/cuerex/contracts.ts`; or (b) git tracks media
(`*.mov/mp4/mp3/wav/png/jpg/jpeg/…`) in the plugin repo. Importing data *values*
from the engine is allowed. Use `--repo DIR` to point at another checkout.

---

## Notes

- All scripts use `argparse`, print progress to **stderr** (keeping stdout/JSON
  output clean), and fail with a clear message — not a traceback — when an
  optional dependency or API key is missing.
- Output directories are created automatically.
