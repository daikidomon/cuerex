# Cuerex helper scripts

Python helpers invoked by the Cuerex skills (via Bash) to produce the data
files consumed by the Remotion project. They never mutate the source video —
they only emit JSON. See `../ARCHITECTURE.md` for the full data contract.

## Setup

```bash
pip install -r requirements.txt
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
