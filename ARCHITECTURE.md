> 🌐 Language: **English** | [日本語](./ARCHITECTURE.ja.md)

# Cuerex — Architecture & Data Contract

Cuerex is a Claude Code plugin that turns a raw talking-head video into a
finished MP4 through 8 chained skills. The product contract is a set of
TypeScript data files that a Remotion project reads. Skills produce data; the
Remotion composition consumes it. **Skills never mutate the source video** —
all cuts/telops/images/SE are expressed as data and composited at render time,
so every step is re-doable.

## The 8 skills (run in order)

| # | Skill | Slash | Output |
|---|-------|-------|--------|
| 1 | Init | `/cuerex-init` | Remotion project + `project-config.json` |
| 2 | Transcribe | `/cuerex-transcribe` | `transcript.json` (local Whisper large-v3) |
| 3 | Transcript fix | `/cuerex-transcript-fix` | `transcript_fixed.json` + grows `typo_dict.json` |
| 4 | Cut | `/cuerex-cut` | `src/data/cutData.ts` (VAD + LLM) |
| 5 | Subtitles | `/cuerex-subtitles` | `src/data/telopData.ts` (+ `segmentTitleData.ts`) |
| 6 | Image gen | `/cuerex-image-gen` | `src/data/insertImageData.ts` + `public/images/*` (Gemini) |
| 6b | Clip gen (optional) | `/cuerex-clip-gen` | `src/data/insertClipData.ts` + `public/clips/*` (HyperFrames) |
| 7 | SE | `/cuerex-se` | `src/data/seData.ts` |
| 8 | Render | `/cuerex-render` | `npm run dev` (Studio) / `npx remotion render` → MP4 |

> Clip gen is an optional renderer-agnostic add-on: HeyGen **HyperFrames** turns
> plain HTML into MP4 motion clips that Remotion composites just like still
> images. Use it only where motion adds value; otherwise `/cuerex-image-gen`
> (stills) is enough.

## Remotion project layout (created by Init from `templates/remotion/`)

```
<project>/
  package.json
  remotion.config.ts
  tsconfig.json
  project-config.json
  typo_dict.json                  # asset, grows over time
  transcript.json                 # from transcribe
  transcript_fixed.json           # from transcript-fix
  transcript_corrections.json     # correction history (feeds typo_dict)
  .cuerex/
    edit-requests.json            # human/AI review notes, not rendered directly
    edit-ops.json                 # validated pending operations, dry-run/apply input
  clipgen/                        # HyperFrames project (HTML compositions), optional
  out/                            # versioned renders (created by render skill)
    v1/
      final_v1.mp4                # the exported video
      data/*.ts                   # snapshot of data files at render time
      project-config.json         # + transcript_fixed.json snapshot
      manifest.json               # version, timestamp, snapshotted files
    v2/ ...
  public/
    source/input.mp4
    images/                       # Gemini output
    clips/                        # HyperFrames MP4 output, optional
    se/                           # SE library (*.mp3/wav)
    bgm/
  src/
    index.ts                      # registerRoot
    Root.tsx                      # <Composition Cuerex> + <Composition ThumbnailCard>
    CuerexVideo.tsx               # thin layer-composite entrypoint
    ThumbnailCard.tsx             # still title/thumbnail card (remotion still)
    cuerex/                       # shared Cuerex Remotion runtime
      config.ts                   # loads project-config.json, format/source/editMode/clips
      timeline.ts                 # source-time <-> edited-time mapping (uses cutData)
      layers/
        CompositionLayer.tsx      # main/sub composited per compositionData (video, muted)
        InsertImageLayer.tsx
        InsertClipLayer.tsx
        TelopLayer.tsx
        SegmentTitleLayer.tsx
        EffectLayer.tsx           # VideoEffects: effectData applied to the footage stack
        AudioTrackLayer.tsx       # the chosen audioTrack (main/sub/external)
        BgmLayer.tsx
        SeLayer.tsx
      telop/
        templates.tsx             # 28 telop styles (rendering implementation)
        registry.json             # telop discovery metadata (use cases, labels, SE hints)
        registry.ts               # typed access to registry.json
        animations.ts             # 19 animations (interpolation helpers)
        fonts.ts                  # genre font stacks (gothic/maru/mincho/handwriting)
      effects/
        effects.tsx               # 15 video effects (registry)
    data/
      cutData.ts
      compositionData.ts          # which source in which box, over time (editMode)
      telopData.ts
      segmentTitleData.ts
      insertImageData.ts
      insertClipData.ts
      seData.ts
      bgmData.ts
      effectData.ts               # video effects on the footage stack (VideoEffects)
      thumbnailData.ts            # ThumbnailCard content (title/subtitle/bg/accent)
```

`src/cuerex/` is Cuerex-maintained runtime code. `src/data/` and
`project-config.json` are the project-specific surface that skills rewrite.

## Separation: generic engine vs project surface

Cuerex keeps a hard line between **reusable capability** and **project content**.

- **Engine (`src/cuerex/`)** — generic capability, driven entirely by data:
  `config.ts`, `timeline.ts`, `layers/*`, `telop/*`, and the data **contracts**
  in `contracts.ts`. Lives in the plugin template, copied into every project.
- **Project surface** — `src/data/*` (values) and `project-config.json`. The only
  files skills rewrite. Media (clips/audio/images) lives in each project's
  `public/` and is **never** committed to the plugin repo.

Two rules make the boundary real:

1. **Capability vs content.** If every project would want it and it is controlled
   by data, it is a *capability* → engine. If it is specific to one video or brand,
   it is *content* → the project's `src/data/` (or its `public/` for media). Code
   can disguise content (e.g. a hand-drawn SVG mascot is still content) — being
   written in TS/TSX does **not** make something generic. Generalize by promoting
   to a capability and moving the specific part out to data (e.g. `ThumbnailCard`
   takes a `character` image path; the project supplies the image).
2. **One-way dependencies.** Contracts flow `engine → data` (data imports types
   from `src/cuerex/contracts.ts`). The engine imports data *values* (e.g.
   `telopData`) but **never types** from `src/data/`. `project-config.json` is read
   only in `config.ts` (the single injection point).

**Before committing the plugin** run `python scripts/check_boundary.py` and
confirm: (a) engine imports no types from `src/data/`, (b) no media is tracked
(`git ls-files`), (c) template `src/data/*` and `project-config.json` are still
generic placeholders.

## Format presets (`src/cuerex/config.ts`)

`project-config.json.format` is one of `"16:9" | "9:16" | "1:1"`.

| format | width | height | label |
|--------|-------|--------|-------|
| 16:9 | 1920 | 1080 | YouTube (横) |
| 9:16 | 1080 | 1920 | Shorts/Reels (縦) |
| 1:1  | 1080 | 1080 | Instagram (正方形) |

fps default 30. Telop font sizes and image aspect ratio derive from format.

## Common And Style Templates (`presets/`, bundled with the plugin)

Cuerex has one Remotion runtime, but project defaults are now split into two
data layers:

- **Common templates** (`presets/common/*.json`) are platform/layout rules:
  format, fps, safe areas, caption font scale, caption width, and caption
  placement. Examples: `youtube-shorts`, `tiktok-vertical`,
  `instagram-reels`, `youtube-landscape`.
- **Style templates** (`presets/styles/*.json`) are content-specific visual
  rules: caption template/color, animation, segment-title style, and pacing.
  Examples: `variety-skit`, `explainer`, `business-talk`.

New projects record `commonTemplate` and `styleTemplate` in `project-config.json`.
The merged `theme` is still stored in the project so the Remotion template stays
self-contained. Legacy combined presets in `presets/*.json` remain supported via
the `preset` field.

Merge order is: runtime defaults → common template → style template → explicit
project/user overrides. Common templates own platform safety (`safeArea`,
`telopY`, `telopMaxWidthPct`); style templates own visual style.

`src/cuerex/config.ts` folds `theme` over `DEFAULT_THEME`, so a project with no
template/theme renders as before. `TelopLayer` reads `telopY` first; if absent,
it falls back to `telopPosition` + `safeArea`. `SegmentTitleLayer` reads
`safeArea.top`; `baseFontSize` includes `telopFontScale`.
`theme.telopDefault*` and `pacing.maxTelopChars` steer `/cuerex-subtitles`.
See `presets/README.md` for the schema.

## Data file contracts (TypeScript)

The interfaces shown below are the **canonical definitions in
`src/cuerex/contracts.ts`**; each `src/data/*` file imports its type from there
and exports only the value. The snippets here are illustrative.

### project-config.json
```jsonc
{
  "projectName": "string",
  "format": "16:9",
  "fps": 30,
  "language": "ja",
  "whisperModel": "large-v3",
  "speakerDiarization": false,  // true => AssemblyAI path

  // Source model + edit mode (see ## Edit modes). Legacy `sourceVideo` is still
  // accepted and maps to sources.main with editMode "solo".
  "editMode": "compose",         // "solo" | "compose"
  "sources": {
    "main":  "public/source/main.mp4",      // 動画1 (required)
    "sub":   "public/source/sub.mp4",       // 動画2 (compose; optional)
    "audio": "public/source/narration.wav"  // 音声 (optional external track)
  },
  "sync":  { "subOffsetSec": 0, "audioOffsetSec": 0 }, // align to main clock
  "audioTrack": "sub",           // "audio" | "main" | "sub" (which audio plays)
  "composer": {
    "template": "fixed-pip",      // fixed-pip | dualcam-basic | screencast | vlog | interview
    "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } }
  },
  // Legacy alias still accepted:
  // "modeParams": { "pip": { "position": "bottomRight", "widthPct": 0.28 } },

  // Base-timeline clip registry (id -> file). Lets the base track be an ordered
  // sequence of clips (concatenation). Omitted => one clip "main" from
  // sources.main. A clip may be an "image" (a static card, e.g. a thumbnail).
  // See ## Clip sequence.
  "clips": [
    { "id": "thumb", "src": "public/source/thumbnail.png", "type": "image", "durationSec": 2.5 },
    { "id": "001", "src": "public/source/001.mp4" },           // type defaults to "video"
    { "id": "002", "src": "public/source/002.mp4" }
  ],

  // Optional, injected by chosen common/style templates. Omitted =>
  // src/cuerex/config.ts DEFAULT_THEME applies, so older projects still render.
  "commonTemplate": "youtube-shorts",
  "styleTemplate": "variety-skit",
  "preset": "era-skit-shorts",              // legacy combined-preset id, optional
  "theme": {
    "telopDefaultTemplate": "varietyWhite",  // TelopTemplate
    "telopDefaultAnimation": "fadeOnly",     // TelopAnimation
    "telopFontScale": 0.92,                  // multiplier on baseFontSize
    "telopPosition": "center",               // "center" | "lowerThird"
    "telopY": 0.58,                          // absolute caption center Y
    "telopMaxWidthPct": 0.9,                 // max caption width
    "safeArea": { "top": 0.12, "bottom": 0.18 }, // fraction of height kept clear
    "segmentHeader": { "style": "eraYellow" } // "bar"|"chip"|"pill"|"terminal"|"eraYellow"
  },
  "pacing": { "maxTelopChars": 14 }          // subtitles-skill hint
}
```

### transcript.json / transcript_fixed.json
```ts
interface TranscriptWord { word: string; start: number; end: number }
interface TranscriptSegment {
  id: number; start: number; end: number; text: string;
  words?: TranscriptWord[];
}
interface Transcript {
  language: string; duration: number; segments: TranscriptSegment[];
}
```
All times are **source-video seconds**.

### typo_dict.json
```jsonc
{ "クロードコード": "ClaudeCode", "ヘイジェン": "Heygen" }  // wrong -> right
```

### transcript_corrections.json
```ts
interface Correction { from: string; to: string; reason: string; source: "dict" | "llm"; at: string /* ISO */ }
type CorrectionLog = Correction[]
```

### .cuerex/edit-requests.json and .cuerex/edit-ops.json

Cuerex supports an iterative refinement loop with `cuerex-editor`:

```text
cuerex skill/Claude instruction
  -> project data changes
  -> cuerex-editor review/manual fix
  -> timestamped AI instructions
  -> cuerex converts them to edit ops
  -> dry-run/apply
  -> review again
```

Keep three layers separate:

1. **Edit request** — human-readable review/instruction notes. These are not
   rendered and are allowed to be imprecise.
2. **Edit op** — a small, validated machine operation. This is the shared
   contract between OSS Cuerex and paid `cuerex-editor`.
3. **Project data** — the final render source (`src/data/telopData.json`,
   `src/data/seData.ts`, `src/data/bgmData.ts`, etc.).

`edit-requests.json` is the queue authored by `cuerex-editor` or by hand:

```ts
export type EditTarget =
  | "telop"
  | "segmentTitle"
  | "se"
  | "bgm"
  | "insertImage"
  | "insertClip"
  | "composition"
  | "effect"
  | "wholeScene";

export interface EditRequest {
  id: string;
  time: number;              // edited-timeline seconds
  target: EditTarget;
  targetId?: string;         // when the note points to an existing item
  status: "open" | "planned" | "applied" | "rejected";
  instructions: string[];
  createdAt: string;         // ISO timestamp
}
```

`edit-ops.json` is produced from requests by Cuerex/Claude, or written by an
advanced user. It is never rendered directly; it is dry-run, validated, then
applied to `src/data/*`.

```ts
export type EditOp =
  | { id: string; type: "update_telop"; targetId: string; patch: Partial<Telop>; reason?: string }
  | { id: string; type: "add_se"; at: number; src: string; volume?: number; reason?: string }
  | { id: string; type: "update_se"; targetId: string; patch: Partial<Se>; reason?: string }
  | { id: string; type: "delete_se"; targetId: string; reason?: string }
  | { id: string; type: "add_bgm"; src: string; volume: number; start: number; reason?: string }
  | { id: string; type: "update_bgm"; index: number; patch: Partial<Bgm>; reason?: string }
  | { id: string; type: "delete_bgm"; index: number; reason?: string }
  | { id: string; type: "add_insert_image"; item: InsertImage; reason?: string }
  | { id: string; type: "update_insert_image"; targetId: string; patch: Partial<InsertImage>; reason?: string }
  | { id: string; type: "delete_insert_image"; targetId: string; reason?: string }
  | { id: string; type: "add_insert_clip"; item: InsertClip; reason?: string }
  | { id: string; type: "update_insert_clip"; targetId: string; patch: Partial<InsertClip>; reason?: string }
  | { id: string; type: "delete_insert_clip"; targetId: string; reason?: string }
  | { id: string; type: "update_composition"; targetId: string; patch: Partial<CompositionSegment>; reason?: string };
```

Required behavior:

- **Dry-run is mandatory before apply.** `cuerex edit-ops dry-run` must validate
  target ids, edited-timeline bounds, enum values, volume ranges, asset paths,
  and report a semantic diff without writing files.
- **Apply is deterministic.** `cuerex edit-ops apply` writes only the affected
  `src/data/*` files after the same validation passes.
- **Render uses project data, not ops.** The final MP4 is produced from updated
  project data. Edit ops are planning/history, not a render layer.

Phase 3 implementation is still intentionally narrow:

```bash
python scripts/edit_ops.py dry-run .cuerex/edit-ops.json --project .
python scripts/edit_ops.py apply .cuerex/edit-ops.json --project .
```

Supported now:

- `update_telop`: dry-run and apply. Reads/writes `src/data/telopData.json`,
  validates the patch, and prints a semantic diff.
- `add_se`: dry-run only. Validates the timestamp, volume, audio extension,
  `src/data/seData.ts` presence, and that the referenced asset exists under
  `public/`. `apply` rejects this op type and writes nothing.

`dry-run` never writes files. `apply` writes only `src/data/telopData.json`
after the same validation passes. Non-telop apply remains blocked until the
corresponding data files are made safe to rewrite as structured data rather
than ad hoc TypeScript text.

### src/data/cutData.ts
Kept segments; edited timeline = their concatenation in array order. `clipId`
names which clip (from project-config `clips`) the segment comes from; omit it
for a single-source project (defaults to `"main"`). Times are clip-local source
seconds. Segments from different clips, concatenated, = a multi-clip timeline
(see ## Clip sequence). Optional `speed` changes playback rate for that segment;
optional `transition` describes how the cut into the segment is bridged.
```ts
export type TransitionType = "crossfade" | "dipToBlack" | "dipToWhite";
export interface Transition { type: TransitionType; duration: number }
export interface KeepSegment {
  clipId?: string; sourceStart: number; sourceEnd: number; reason?: string;
  speed?: number; transition?: Transition;
}
export const cutData: KeepSegment[];
```

### src/data/compositionData.ts
Which source appears in which box, over time (set by the edit mode). Times are
**edited-timeline seconds**. Empty => `main` full for the whole timeline (legacy
single-source behavior). See ## Edit modes.
```ts
export type Slot = "main" | "sub";
export type Box = "full" | "pip" | "leftHalf" | "rightHalf";
export interface Region {
  source: Slot; box: Box;
  rect?: { xPct: number; yPct: number; wPct: number; hPct: number }; // 0..1 override
  fit?: "cover" | "contain"; radiusPx?: number; borderPx?: number;
}
export interface CompositionSegment { id: string; start: number; end: number; regions: Region[] }
export const compositionData: CompositionSegment[];
```

### src/data/telopData.json (+ thin telopData.ts)
Times in **edited-timeline seconds**. The telop array lives in
`src/data/telopData.json` (the source of truth); `src/data/telopData.ts` is a
thin module that imports the JSON and re-exports it with types, so the Remotion
composition and the GUI editor (cuerex-editor, Zod-validated) edit the same file
without TS serialization. `/cuerex-subtitles` writes the `.json`. Older projects
with a fat `telopData.ts` are migrated to `.json` + thin `.ts` on first open.
```ts
export type TelopTemplate =
  | "whiteBlue" | "whiteBlueV2"          // main
  | "red" | "orangeGradient"             // emphasis
  | "blackOnWhite" | "cruelNavy" | "purpleGradient"; // negative
export type TelopAnimation =
  | "none" | "slideIn" | "fadeOnly" | "slideFromLeft"
  | "fadeBlurFromBottom" | "slideLeftFadeBlur"
  | "fadeFromRight" | "fadeFromLeft" | "charByChar";
export interface Telop {
  id: string; start: number; end: number; text: string;
  template: TelopTemplate; animation: TelopAnimation;
}
export const telopData: Telop[];
```

### src/data/segmentTitleData.ts
```ts
export interface SegmentTitle { id: string; start: number; end: number; text: string }
export const segmentTitleData: SegmentTitle[];
```

### src/data/insertImageData.ts
```ts
export interface InsertImage {
  id: string; start: number; end: number; src: string; // public/images/...
  widthPct: number;        // 0..1 of composition width
  position: "center" | "top" | "bottom" | "topRight" | "bottomRight";
  animation?: TelopAnimation;
}
export const insertImageData: InsertImage[];
```

### src/data/insertClipData.ts
HTML-generated motion clips (HyperFrames). Times in **edited-timeline seconds**.
```ts
export interface InsertClip {
  id: string; start: number; end: number; src: string; // public/clips/...
  widthPct: number;        // 0..1 of composition width; ignored when fullscreen
  position: "center" | "top" | "bottom" | "topRight" | "bottomRight" | "fullscreen";
  animation?: TelopAnimation;
  muted?: boolean;         // default true
}
export const insertClipData: InsertClip[];
```

### src/data/seData.ts
```ts
export interface Se { id: string; at: number; src: string; volume?: number } // public/se/...
export const seData: Se[];
```

### src/data/bgmData.ts
```ts
export interface Bgm { src: string; volume: number; start: number } // public/bgm/...
export const bgmData: Bgm[];
```

## Layer z-order (back → front)
1. CompositionLayer (sources main/sub composited per `compositionData`,
   time-warped by `cutData`; **video muted** — audio is separate)
2. TransitionLayer (cut-point crossfade / dip from `KeepSegment.transition`)
3. InsertImageLayer
4. InsertClipLayer (HyperFrames motion clips; optional)
   (1–4 are wrapped by **VideoEffects** — `EffectLayer.tsx` — which applies
   `effectData` zoom/shake/grade/overlay effects to the footage stack only,
   never to captions)
5. TelopLayer
6. SegmentTitleLayer
7. AudioTrackLayer (the chosen `audioTrack`: external `audio` / `sub` / `main`,
   time-warped by `cutData`)
8. BgmLayer (audio)
9. SeLayer (audio, top)

## Edit modes (`editmodes/*.json`, bundled with the plugin)

Separate from common/style templates, the **edit mode** decides the *source
structure* and *how the sources composite*.
The single `sourceVideo` generalizes to three slots — `main` (動画1), `sub`
(動画2), `audio` (音声 / narration) — aligned to the **main** clock via `sync`
offsets (`fileTime = master − offset`). Which audio plays is `audioTrack`
(`audio`/`sub`/`main`); the videos are muted and `AudioTrackLayer` plays the one
track. `compose` enables Composer, the abstract multi-source layout engine.
Composer templates emit the same `compositionData`, so the renderer and the
editor refinement layer are shared; a new template is just a new first-draft
generator.

| mode | sources | gist |
|------|---------|------|
| `solo` | main | one video, full frame, main audio (legacy default) |
| `compose` | main (+sub +audio) | Composer core; default template is `fixed-pip` |

`/cuerex-init` lists `editmodes/*.json` and writes `editMode`/`sources`/`sync`/
`audioTrack`/`composer`. `/cuerex-compose` generates `compositionData` from
`composer.template`. No `compositionData` => `CompositionLayer` renders `main`
full (legacy behavior), so older projects render unchanged. Templates such as
`fixed-pip`, `dualcam-basic`, `screencast`, `vlog`, and `interview` reuse this. See
`docs/COMPOSE_DESIGN.md` and `editmodes/README.md`.

## Clip sequence (multi-clip base timeline)

Orthogonal to edit mode: the **base track can be an ordered sequence of clips**,
so multiple videos are concatenated / reordered / trimmed / replaced — all as
data. The whole generalization is one field: each `cutData` segment names its
`clipId` (registry in project-config `clips`), and the edited timeline is the
concatenation of segments in array order. Each clip has its **own clock** — no
cross-clip sync (concatenation, not overlay).

- **Single source = one clip** (`clipId: "main"` / omitted) → identical to the
  pre-clip behavior. Fully backward compatible.
- **Concatenate** = `cutData` segments from clip A, then B, then C.
- **Reorder / trim / replace / insert** = reorder array / change `sourceStart`
  `sourceEnd` / swap `clipId` / splice an entry.
- `CompositionLayer`'s `main` slot resolves the active clip per segment via
  `clipPathById(clipId)`; `AudioTrackLayer` plays each clip's own audio per
  segment when `audioTrack: "main"`.

**Image clips (static cards).** A clip with `type: "image"` (+ `durationSec`) is
a full-screen still card — `CompositionLayer` renders it with `<Img>` and
`AudioTrackLayer` outputs **silence** for it. A **thumbnail / opening card** is
just an image clip placed **first** in `clips` + a leading `cutData` segment
(`sourceEnd = durationSec`). The card PNG is produced by the `ThumbnailCard`
composition (`src/ThumbnailCard.tsx` + `src/data/thumbnailData.ts`) via
`npx remotion still ThumbnailCard public/source/thumbnail.png`. See
`/cuerex-thumbnail`. Adding a leading card shifts the edited timeline by
`durationSec` (shift telop/composition times accordingly, or author them after).

`/cuerex-init` writes the `clips` registry from N ordered source files;
`/cuerex-transcribe` transcribes each clip and tags segments with `clipId`;
`/cuerex-cut` writes clip-aware `cutData`. See `docs/CLIP_TIMELINE_DESIGN.md`.

## Helper scripts (`scripts/`, invoked by skills via Bash)
- `transcribe.py` — faster-whisper large-v3 → transcript.json (AssemblyAI fallback when diarization)
- `fix_transcript.py` — apply typo_dict.json, emit transcript_fixed.json + corrections log; LLM pass done by Claude
- `detect_vad.py` — silero-vad → speech/silence intervals JSON (consumed by cut skill + Claude LLM)
- `watch_video.py` — source video → watch pack (timestamped keyframes + contact-sheet
  grids + MANIFEST) so Claude can look at the footage before cutting (`/cuerex-watch`)
- `generate_images.py` — Gemini API image generation with format-driven aspect ratio
- `version_output.py` — reserve the next `out/vN/` slot, snapshot the data files,
  print the target MP4 path (used by the render skill for versioned exports)
- `requirements.txt` — python deps

## Edited-timeline mapping (`src/cuerex/timeline.ts`)
Given `cutData`, expose `sourceToEdited(clipId, t)` and `editedToSource(t)`
(returns `{ clipId, sec }` — the active clip + clip-local second) plus
`editedDuration`. Telop/image/SE/composition times are authored in edited time;
`CompositionLayer` and `AudioTrackLayer` map edited frames back to source frames
(per clip for the base track; minus its `sync` offset for the `sub` overlay) so
cut regions are skipped.
