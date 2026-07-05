> 🌐 Language: **English** | [日本語](./README.ja.md)

# Cuerex🦖

Cuerex is a Claude Code plugin that turns a raw talking-head video into a
finished, styled MP4 through **8 chained skills** (plus 1 optional clip-gen step),
each invoked as a slash command. It is built on
[Remotion](https://www.remotion.dev/): every skill produces (or grows) a small
set of **TypeScript data files**, and a Remotion composition consumes them at
render time.

## Data-driven philosophy

**Skills never mutate the source video.** Cuts, telops, inserted images, and
sound effects are all expressed as *data* and composited at render time. The
original `public/source/input.mp4` is read-only.

Consequences:
- Every step is **re-doable** — re-running a skill just rewrites a data file.
- The pipeline is **inspectable** — open `src/data/*.ts` to see exactly what the
  edit is doing.
- The same data renders to **any format** (16:9 / 9:16 / 1:1) by changing one
  field in `project-config.json`.
- Iterative refinements can be planned as `.cuerex/edit-requests.json` and
  `.cuerex/edit-ops.json`, dry-run as a semantic diff, then applied to
  `src/data/*` before the final render.

Each skill orchestrates three kinds of work: running helper **Python scripts**
(in the plugin's `scripts/`), having Claude do **LLM reasoning** (typo
correction, cut-point selection, telop template/animation choice, image-point
detection, SE selection), and writing **TypeScript data files** into the
Remotion project.

## Runtime vs template data

Generated Remotion projects keep Cuerex-maintained rendering logic under
`src/cuerex/`: config resolution, timeline mapping, shared layers, and telop
rendering. Project-specific state stays in `project-config.json` and
`src/data/*.ts`, which are the files skills rewrite. New use cases should
prefer `presets/*.json`, `editmodes/*.json`, and generated data over duplicating
the Remotion template.

## Install

1. Clone or copy this plugin so the directory contains
   `.claude-plugin/plugin.json`.
2. Add it as a Claude Code plugin (e.g. via your plugin marketplace/config, or by
   placing it in your Claude Code plugins directory). Once registered, the
   skills appear as `/cuerex-*` slash commands.
3. Install the local prerequisites:

   ```bash
   cd /path/to/cuerex
   python3 -m venv .venv
   source .venv/bin/activate
   python -m pip install --upgrade pip
   python -m pip install -r requirements.txt
   ```

   `requirements.txt` delegates to `scripts/requirements.txt`, which contains
   the Python helper dependencies such as `faster-whisper`, `assemblyai`,
   `torch`, `torchaudio`, `silero-vad`, `google-genai`, `soundfile`, and
   `numpy`.
4. Install the system/runtime prerequisites:

   ```bash
   # macOS
   brew install ffmpeg

   # Debian/Ubuntu
   sudo apt-get install ffmpeg

   node --version  # must be 22+
   npm --version
   ```

   Set `ASSEMBLYAI_API_KEY` only when using diarization, and set
   `GEMINI_API_KEY` or `GOOGLE_API_KEY` only when using image generation. The
   optional `/cuerex-clip-gen` step additionally uses
   [HyperFrames](https://github.com/heygen-com/hyperframes) via
   `npx hyperframes` (no install needed; needs Node 22+ and ffmpeg).

Paths to bundled assets use `${CLAUDE_PLUGIN_ROOT}` — e.g.
`${CLAUDE_PLUGIN_ROOT}/scripts/transcribe.py`,
`${CLAUDE_PLUGIN_ROOT}/templates/remotion/`.

## Usage (quickstart)

Drive the whole thing from Claude Code by running the skills in order. Hand Claude
your raw video and:

```text
/cuerex-init            # answer the hearing: format, name, source path, language, diarization
/cuerex-transcribe      # → transcript.json
/cuerex-transcript-fix  # → transcript_fixed.json (+ grows typo_dict.json)
/cuerex-watch           # optional → work/watch/ (Claude watches the footage: keyframe grids + cut findings)
/cuerex-cut             # → src/data/cutData.ts
/cuerex-subtitles       # → src/data/telopData.ts (+ segmentTitleData.ts)
/cuerex-image-gen       # → src/data/insertImageData.ts (+ public/images/)
/cuerex-clip-gen        # optional → src/data/insertClipData.ts (+ public/clips/)
/cuerex-se              # → src/data/seData.ts
/cuerex-render          # npm run dev (Studio) / render → versioned out/vN/final_vN.mp4
```

Each step writes a data file you can inspect/tweak before moving on. Re-run any
step anytime — it just rewrites its data file. Per-step details (exact commands,
inputs, outputs) live in each `skills/cuerex-*/SKILL.md`; script-level usage is
in `scripts/README.md`; the data contract is in `ARCHITECTURE.md`.

## The pipeline (8 skills + optional clip-gen)

```
  /cuerex-init           hearing → copy templates/remotion → project-config.json
        │                   → public/source/input.mp4 → npm install
        ▼
  /cuerex-transcribe     transcribe.py (Whisper large-v3, --diarize)
        │                   → transcript.json
        ▼
  /cuerex-transcript-fix fix_transcript.py (dict pass) + Claude LLM pass
        │                   → transcript_fixed.json ; grows typo_dict.json
        ▼                   (+ transcript_corrections.json)
  /cuerex-cut            detect_vad.py + Claude → src/data/cutData.ts
        │                   (VAD + LLM keep natural breathing)
        ▼
  /cuerex-subtitles      Claude split + template + animation
        │                   → src/data/telopData.ts (+ segmentTitleData.ts)
        ▼
  /cuerex-image-gen      Claude prompts + generate_images.py (Gemini, format)
        │                   → src/data/insertImageData.ts + public/images/*
        ▼
  /cuerex-clip-gen       Claude writes HTML + HyperFrames render (optional)
        │  (optional)       → src/data/insertClipData.ts + public/clips/*
        ▼
  /cuerex-se             Claude maps beats → src/data/seData.ts (public/se/*)
        │
        ▼
  /cuerex-render         npm run dev (Studio) / render → out/vN/final_vN.mp4
                            7-layer composite, format switching, versioned export
```

## The layer composite (back → front)

1. **CompositionLayer** — sources (main/sub) composited per `compositionData`,
   time-warped by `cutData` (video muted). See **Edit modes** below.
2. **InsertImageLayer** — `insertImageData.ts`.
3. **InsertClipLayer** — `insertClipData.ts` (HyperFrames motion clips; optional).
4. **TelopLayer** — `telopData.ts` (7 templates, 9 animations).
5. **SegmentTitleLayer** — `segmentTitleData.ts` (per-scene top header; style
   `pill`/`chip`/`bar` is themed per preset/format, e.g. chip on 9:16, pill on 16:9).
6. **AudioTrackLayer** — the chosen `audioTrack` (external/sub/main), time-warped.
7. **BgmLayer** — `bgmData.ts` (audio).
8. **SeLayer** — `seData.ts` (audio, top).

## Edit modes

An **edit mode** decides the source structure and how sources composite — a third
axis alongside `format` and `preset`. Pass it at `/cuerex-init`:

- **`solo`** — one video, full frame (default; backward-compatible).
- **`compose`** — a **main** video full-frame + a **sub** video as a persistent
  picture-in-picture + a single **audio** track. E.g. a screen recording (`main`)
  with a performer/narration video (`sub`, `audioTrack:"sub"`) in the corner.

All modes emit one `compositionData` contract, so the renderer is shared and new
modes (`screencast`, `vlog`, …) just add a first-draft generator. See
`editmodes/README.md` and `docs/COMPOSE_DESIGN.md`.

**Clip sequence (concatenation).** Orthogonal to edit mode, the base track can be
an ordered sequence of clips — multiple videos concatenated/reordered/trimmed as
data (each `cutData` segment names its `clipId`). A single source is just one
clip. A clip can also be a static **image card** (`type: "image"`) — e.g. an
opening **thumbnail/cover** as the first clip (`/cuerex-thumbnail`, rendered via
the `ThumbnailCard` composition). See `docs/CLIP_TIMELINE_DESIGN.md`.

## Formats

| format | width × height | label |
|--------|----------------|-------|
| 16:9 | 1920 × 1080 | YouTube (横) |
| 9:16 | 1080 × 1920 | Shorts/Reels (縦) |
| 1:1  | 1080 × 1080 | Instagram (正方形) |

fps defaults to 30. See `ARCHITECTURE.md` for the full data contract (file
layout, TypeScript types, helper scripts, and the edited-timeline mapping).

---

## Edit ops and editor refinement

Cuerex can be used in a refinement loop with `cuerex-editor`:

```text
Cuerex instruction -> data files -> editor review/manual fixes
-> timestamped AI instructions -> edit ops -> dry-run/apply -> review again
```

`edit ops` are not a render layer. They are validated operations such as
`update_telop`, `add_se`, `update_bgm`, or `add_insert_clip` that update
`src/data/*`. OSS users can run a dry-run semantic diff before applying ops;
the paid editor provides the visual timeline/audio preview that avoids repeated
encode-check cycles. See `ARCHITECTURE.md` for the contract.
