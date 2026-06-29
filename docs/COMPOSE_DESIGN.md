> 🌐 Language: **English** | [日本語](./COMPOSE_DESIGN.ja.md)

# Cuerex `compose` — Design (Phase 1)

Status: **design**, not yet implemented. Scope: the `compose` edit mode only.
Smart modes (`screencast`, `vlog`, `dualcam`) and auto audio-sync are **out of
scope** here — they layer on the same foundation later.

## 1. Goal

`compose` is Cuerex's core multi-source feature: hand it a **main video**, an
optional **sub video**, and an optional **separate audio track**, pick the edit
mode, and Cuerex composites them. Phase 1 `compose` is the simplest, judgment-
free composite:

- **main** → full frame
- **sub** → persistent picture-in-picture (corner)
- **audio** → external track replaces the videos' embedded audio

It establishes the foundation every later mode reuses: the multi-source model,
manual sync offsets, the generic `CompositionLayer`, a separate audio track, and
the `editMode` mechanism. Once `compose` renders end-to-end, a new mode is "just
a different way to generate `compositionData`."

Philosophy (unchanged): **AI proposes data, the human curates it.** Skills never
mutate source media; all edits are data and composited at render time.

## 2. Three orthogonal axes

`compose` adds a third independent dimension to the existing two:

| Axis | Decides | Set by |
|------|---------|--------|
| `format` | dimensions (16:9 / 9:16 / 1:1) | existing |
| `preset` | theme / caption defaults | existing |
| **`editMode`** | **source structure & how they composite** | **new** |

`editMode` is passed at edit time (see §9). `compose` is one mode; `solo`
(main-only, today's behavior) is the backward-compatible default.

## 3. Source model (`project-config.json`)

The single `sourceVideo` field generalizes to a 3-slot `sources` object.

```jsonc
{
  // ...existing projectName / format / fps / language / whisperModel / etc...
  "editMode": "compose",                  // "solo" | "compose" (Phase 1)
  "sources": {
    "main":  "public/source/main.mp4",    // 動画1 — required
    "sub":   "public/source/sub.mp4",     // 動画2 — optional (compose only)
    "audio": "public/source/narration.wav"// 音声 — optional external track
  },
  "sync":  { "subOffsetSec": 0, "audioOffsetSec": 0 }, // align to main clock
  "audioTrack": "audio",                  // "audio" | "main" | "sub"
  "modeParams": { "pip": { "position": "bottomRight", "widthPct": 0.28 } }
}
```

- **Master clock = `main`.** All `cutData`/`compositionData` source-times are in
  **main seconds**. A slot's file time = `masterTime − sync.<slot>OffsetSec`
  (so `subFileTime = master − subOffsetSec`). main's offset is implicitly 0.
- **`audioTrack`** selects which audio plays. `"audio"` → external file plays and
  every video is muted. `"main"`/`"sub"` → that source's embedded audio plays,
  others muted, no external file needed.
- **`modeParams`** overrides the mode's defaults (merged like `preset`/`theme`).

### Backward compatibility (hard requirement)

- Old config with `sourceVideo` and no `sources` → treat as
  `sources.main = sourceVideo`, `editMode = "solo"`, `audioTrack = "main"`.
- No `compositionData` file → `CompositionLayer` renders `main` full for the
  whole timeline (= today's `BaseVideoLayer` behavior). Existing projects render
  unchanged.

## 4. Unified composition contract

Every mode reduces to "when, which source, in what box." One data file expresses
all of them; `compose` Phase 1 uses a trivial single segment.

```ts
// src/data/compositionData.ts — times in EDITED-timeline seconds
export type Slot = "main" | "sub";
export type Box = "full" | "pip" | "leftHalf" | "rightHalf";

export interface Region {
  source: Slot;
  box: Box;
  rect?: { xPct: number; yPct: number; wPct: number; hPct: number }; // 0..1 override
  fit?: "cover" | "contain";          // default: full→cover, pip→cover
  radiusPx?: number;                  // pip rounded corners
  borderPx?: number;                  // pip border
  // paint order = array order; later regions draw on top (pip after full)
}
export interface CompositionSegment {
  id: string; start: number; end: number; regions: Region[];
}
export const compositionData: CompositionSegment[];
```

`compose` Phase 1 output (one full-duration segment):

```ts
export const compositionData: CompositionSegment[] = [
  { id: "c1", start: 0, end: <editedDuration>, regions: [
    { source: "main", box: "full" },
    { source: "sub",  box: "pip", radiusPx: 12, borderPx: 2 },
  ]},
];
```

`solo` equivalent (or absent file): `[{ regions: [{ source: "main", box: "full" }] }]`.

### Box → rect resolution (at render)

| Box | rect (fraction of frame) |
|-----|--------------------------|
| `full` | 0, 0, 1, 1 |
| `leftHalf` / `rightHalf` | 0,0,.5,1 / .5,0,.5,1 |
| `pip` | derived from `modeParams.pip.position` + `widthPct`, with a default 3% margin; height from `widthPct × frameAspect ÷ sourceAspect` (or `fit:cover` into a fixed box) |

Aspect mismatch (e.g. a 16:9 sub in a 9:16 pip box) is absorbed by `fit:cover`
(crop) — natural for a facecam/person. `rect` lets a power user place anything.

## 5. `editMode` registry (official, bundled)

Modes live in `editmodes/*.json` (same "official-only" model as presets). A mode
declares required sources, default audio routing, the skill that generates
`compositionData`, and default params.

```jsonc
// editmodes/compose.json
{ "id": "compose", "label": "2画面合成（メイン＋サブ＋音声）",
  "requires": ["main"], "optional": ["sub", "audio"],
  "audioTrack": "audio",
  "decisionSkill": "cuerex-compose",
  "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } } }
```
```jsonc
// editmodes/solo.json
{ "id": "solo", "label": "1カメラ（トーク）",
  "requires": ["main"], "optional": [], "audioTrack": "main",
  "decisionSkill": null, "params": {} }
```

## 6. `/cuerex-compose` skill

Trivial in Phase 1 (no AI judgment): read `editedDuration` (from `cutData` via
`timeline.ts`), emit one `compositionData` segment = main full + sub pip, using
`modeParams.pip`. If `sources.sub` is absent, emit main-full only (degrades to
solo-like). Runs after `/cuerex-cut`.

> Later modes replace this skill's body with a real first-draft generator
> (screencast: activity+VAD; vlog: narration-driven A/B). The contract it writes
> (`compositionData.ts`) does not change.

## 7. Remotion changes (local)

- **`BaseVideoLayer` → `CompositionLayer`.** Reads `compositionData`. Algorithm:
  for each composition segment, for each region, intersect the segment's edited
  interval with `segmentMap` (cut) entries; for each intersection render one
  `OffthreadVideo` of the region's source, positioned by the resolved rect,
  `startFrom = secToFrames(editedToSource(intersectionStart) − slotOffset)`,
  **muted** (audio handled separately). Phase 1 = one segment, so this reduces to
  iterating `segmentMap` with fixed regions.
- **New `AudioTrackLayer`.** If `audioTrack === "audio"`, render `<Audio>` of the
  external file per `segmentMap` entry, `startFrom = … − audioOffsetSec`. If
  `"main"`/`"sub"`, that source's `OffthreadVideo` is **not** muted instead and
  no separate audio layer is used.
- **`CuerexVideo` z-order:** CompositionLayer → InsertImage → InsertClip → Telop
  → SegmentTitle → AudioTrack → Bgm → Se. (Telops stay above all video.)
- `timeline.ts` (`segmentMap`, `editedToSource`, `editedDurationInFrames`) and
  `Root.tsx` duration are **unchanged** — master clock is still `main`.

## 8. Audio & clock coherence

- **External audio replaces** (locked decision): videos muted, `<Audio>` plays.
- Audio is time-warped by `cutData` exactly like video, so removed regions are
  dropped from the audio too — no drift.
- **Transcribe/cut run on `audioTrack`'s file**, then times are shifted to the
  master clock by `+ <slot>OffsetSec` before being written to `transcript`/
  `cutData`. Common case is offset 0 (同録), so this is a no-op there. Documented
  so the offset path stays correct.

## 9. Passing the edit mode

Three entry points, all resolving to `project-config.json.editMode`:

1. Persisted in `project-config.json` (set at init).
2. Chosen in `/cuerex-init`'s hearing (lists `editmodes/*.json`).
3. Runtime override flag, e.g. `/cuerex-init --mode compose`.

`/cuerex-init` intake gains: editMode selection → required/optional source paths
(copy each into `public/source/`, rotation-bake video sources) → manual
`sync` offsets (default 0) → `audioTrack`. Format/preset hearing unchanged.

## 10. Pip vs telop / safe area

Default pip avoids the lower-third caption band: in 16:9 default `bottomRight`
is fine; in 9:16 prefer `topRight`. The resolver reads `theme.safeArea` so the
pip margin respects the active preset. (Per-format default position lives in the
mode params / resolver.)

## 11. `insertClip` vs `sub`

Kept separate: `sub` is a timeline-synced **primary source** (persistent pip);
`insertClip` is **generated b-roll** dropped at points. No unification in Phase 1.

## 12. Render output

Unchanged — `version_output.py` snapshots `compositionData.ts` along with the
other `src/data/*.ts`, so each compose/editor iteration is its own `out/vN/`.

## 13. Out of scope (Phase 1)

- Smart `compositionData` generation (screencast activity-switching, vlog A/B).
- Automatic audio sync (`sync_cameras.py` xcorr) — manual offsets only.
- Audio **mixing** (external + embedded) — replacement only.
- Transitions between composition segments (`crossfade`/`slide`).
- `cuerex-editor` (the time-coded NL patch layer) — separate feature.

## 14. Risks / edge cases

- **Sync when main is silent** (e.g. pure screen capture): audio xcorr has no
  reference → manual offset is the only Phase-1 path. Documented in init.
- **Differing source dimensions/fps**: `fit:cover` handles size; fps differences
  are resolved by `OffthreadVideo` time mapping (master clock is main's fps).
- **iPhone rotation**: rotation-bake each video source on intake (known gotcha).
- **No `sub` but `editMode=compose`**: degrade to main-full (skill emits no pip).

## 15. Implementation surface (for later)

New: `editmodes/{compose,solo}.json`, `skills/cuerex-compose/SKILL.md`,
`templates/remotion/src/data/compositionData.ts`,
`templates/remotion/src/cuerex/layers/CompositionLayer.tsx`,
`templates/remotion/src/cuerex/layers/AudioTrackLayer.tsx`.

Changed: `src/cuerex/config.ts` (ProjectConfig: `editMode`/`sources`/`sync`/`audioTrack`/
`modeParams`, with `sourceVideo` back-compat), `src/CuerexVideo.tsx` (swap
BaseVideoLayer→CompositionLayer, add AudioTrackLayer), remove/replace
`src/cuerex/layers/BaseVideoLayer.tsx`, `skills/cuerex-init` (multi-source + mode
intake), `skills/cuerex-transcribe` & `cuerex-cut` (run on `audioTrack`, shift to
master clock), `ARCHITECTURE.md` (sources model, editMode, compositionData
contract).

> **Note (current layout):** engine code referenced here as `src/config.ts` / `src/timeline.ts` / `src/layers/*` / `src/telop/*` now lives under **`src/cuerex/`**. `src/data/*` and `project-config.json` remain the project-specific surface. See ARCHITECTURE.md.
