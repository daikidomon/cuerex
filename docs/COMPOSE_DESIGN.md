> 🌐 Language: **English** | [日本語](./COMPOSE_DESIGN.ja.md)

# Cuerex Composer — Design

Status: **implemented foundation**, evolving templates. Scope: the `compose`
edit mode and the Composer templates that generate `compositionData`.
Automatic audio sync is still out of scope; manual offsets remain the baseline.

## 1. Goal

`compose` is Cuerex's multi-source edit mode. It enables **Composer**, the
abstract layer that places synchronized sources over time. Hand it a **main
video**, an optional **sub video**, and an optional **separate audio track**;
then pick a Composer template that generates the first-draft layout.

Composer Core is intentionally generic:

- **sources**: `main`, optional `sub`, optional `audio`
- **layouts**: full, pip, split, or explicit rect
- **timing**: edited-timeline `start` / `end`
- **sync**: manual source offsets against the main clock
- **style**: fit, radius, border, and future transitions

Concrete behavior belongs to **Composer templates**, not separate core modes:
`fixed-pip`, `dualcam-basic`, `screencast`, `vlog`, `interview`, etc. For
example, `vlog` is a template/recipe for a specific editorial style, not a new
rendering primitive.

Philosophy (unchanged): **AI proposes data, the human curates it.** Skills never
mutate source media; all edits are data and composited at render time.

## 2. Three orthogonal axes

Composer is configured across independent project axes:

| Axis | Decides | Set by |
|------|---------|--------|
| `commonTemplate` | platform dimensions / safe caption placement | existing |
| `styleTemplate` | caption style / pacing defaults | existing |
| **`editMode`** | **high-level source structure** | **new** |
| **`composer.template`** | **first-draft multi-source layout recipe** | **new for compose** |

`editMode` is passed at edit time (see §9). `compose` is the multi-source mode;
`solo` (main-only, today's behavior) is the backward-compatible default.
`composer.template` refines `compose` without creating `editMode: "vlog"` or
`editMode: "dualcam"`.

## 3. Source model (`project-config.json`)

The single `sourceVideo` field generalizes to a 3-slot `sources` object.

```jsonc
{
  // ...existing projectName / format / fps / language / whisperModel / etc...
  "editMode": "compose",                  // "solo" | "compose"
  "sources": {
    "main":  "public/source/main.mp4",    // 動画1 — required
    "sub":   "public/source/sub.mp4",     // 動画2 — optional for Composer
    "audio": "public/source/narration.wav"// 音声 — optional external track
  },
  "sync":  { "subOffsetSec": 0, "audioOffsetSec": 0 }, // align to main clock
  "audioTrack": "audio",                  // "audio" | "main" | "sub"
  "composer": {
    "template": "fixed-pip",              // fixed-pip | dualcam-basic | screencast | vlog | interview
    "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } }
  }
}
```

- **Master clock = `main`.** All `cutData`/`compositionData` source-times are in
  **main seconds**. A slot's file time = `masterTime − sync.<slot>OffsetSec`
  (so `subFileTime = master − subOffsetSec`). main's offset is implicitly 0.
- **`audioTrack`** selects which audio plays. `"audio"` → external file plays and
  every video is muted. `"main"`/`"sub"` → that source's embedded audio plays,
  others muted, no external file needed.
- **`composer.template`** selects the layout recipe. It writes the same
  `compositionData` contract regardless of template.
- **`composer.params`** overrides template defaults (merged like `theme`).
  Legacy `modeParams.pip` is still accepted as an alias for pip params.

### Backward compatibility (hard requirement)

- Old config with `sourceVideo` and no `sources` → treat as
  `sources.main = sourceVideo`, `editMode = "solo"`, `audioTrack = "main"`.
- No `compositionData` file → `CompositionLayer` renders `main` full for the
  whole timeline (= today's `BaseVideoLayer` behavior). Existing projects render
  unchanged.

## 4. Unified composition contract

Every Composer template reduces to "when, which source, in what box." One data
file expresses all of them; `fixed-pip` uses a trivial single segment while
`dualcam-basic` or `vlog` may emit many segments.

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

`fixed-pip` template output (one full-duration segment):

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
| `pip` | derived from `composer.params.pip.position` + `widthPct`, with a default 3% margin; height from `widthPct × frameAspect ÷ sourceAspect` (or `fit:cover` into a fixed box) |

Aspect mismatch (e.g. a 16:9 sub in a 9:16 pip box) is absorbed by `fit:cover`
(crop) — natural for a facecam/person. `rect` lets a power user place anything.

## 5. `editMode` registry (official, bundled)

Modes live in `editmodes/*.json` (same "official-only" model as templates). A mode
declares required sources, default audio routing, the skill that generates
`compositionData`, and Composer defaults.

```jsonc
// editmodes/compose.json
{ "id": "compose", "label": "Composer（複数ソース合成）",
  "requires": ["main"], "optional": ["sub", "audio"],
  "audioTrack": "audio",
  "decisionSkill": "cuerex-compose",
  "composer": {
    "template": "fixed-pip",
    "templates": ["fixed-pip", "dualcam-basic", "screencast", "vlog", "interview"],
    "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } }
  },
  "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } } }
```
```jsonc
// editmodes/solo.json
{ "id": "solo", "label": "1カメラ（トーク）",
  "requires": ["main"], "optional": [], "audioTrack": "main",
  "decisionSkill": null, "params": {} }
```

## 6. `/cuerex-compose` skill

`/cuerex-compose` is the Composer template generator. It reads
`composer.template`, `editedDuration` (from `cutData` via `timeline.ts`), and
any user-provided layout intent, then emits `compositionData`. If `sources.sub`
is absent, it emits main-full only (degrades to solo-like). Runs after
`/cuerex-cut`.

Template examples:
- `fixed-pip`: one full-duration segment = main full + sub pip.
- `dualcam-basic`: main stays primary; sub appears as pip/full/split/hidden
  across selected intervals.
- `screencast`: screen/main plus presenter/sub defaults.
- `vlog`: concrete style recipe for vlog-like A/B camera or context cutaways.
- `interview`: alternating or split layouts for interview footage.

The contract it writes (`compositionData.ts`) does not change.

## 7. Remotion changes (local)

- **`BaseVideoLayer` → `CompositionLayer`.** Reads `compositionData`. Algorithm:
  for each composition segment, for each region, intersect the segment's edited
  interval with `segmentMap` (cut) entries; for each intersection render one
  `OffthreadVideo` of the region's source, positioned by the resolved rect,
  `startFrom = secToFrames(editedToSource(intersectionStart) − slotOffset)`,
  **muted** (audio handled separately). A one-segment template simply reduces to
  iterating `segmentMap` with fixed regions.
- **`AudioTrackLayer`.** Plays exactly one selected source track. If
  `audioTrack === "audio"`, render `<Audio>` of the external file per
  `segmentMap` entry, `startFrom = … − audioOffsetSec`. If `"main"` or `"sub"`,
  it renders that source's embedded audio as the separate audio layer.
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

`/cuerex-init` intake: common/style template selection → editMode selection → Composer template selection for
`compose` → required/optional source paths
(copy each into `public/source/`, rotation-bake video sources) → manual
`sync` offsets (default 0) → `audioTrack`.

## 10. Pip vs telop / safe area

Default pip avoids the lower-third caption band: in 16:9 default `bottomRight`
is fine; in 9:16 prefer `topRight`. The resolver reads `theme.safeArea` so the
pip margin respects the active common template. (Per-format default position lives in the
mode params / resolver.)

## 11. `insertClip` vs `sub`

Kept separate: `sub` is a timeline-synced **primary source** available to
Composer templates; `insertClip` is **generated b-roll** dropped at points.

## 12. Render output

Unchanged — `version_output.py` snapshots `compositionData.ts` along with the
other `src/data/*.ts`, so each Composer/editor iteration is its own `out/vN/`.

## 13. Out of scope

- Automatic audio sync (`sync_cameras.py` xcorr) — manual offsets only.
- Audio **mixing** (external + embedded) — replacement only.
- Transitions between composition segments (`crossfade`/`slide`).
- `cuerex-editor` (the time-coded NL patch layer) — separate feature.

## 14. Risks / edge cases

- **Sync when main is silent** (e.g. pure screen capture): audio xcorr has no
  reference → manual offset is the current path. Documented in init.
- **Differing source dimensions/fps**: `fit:cover` handles size; fps differences
  are resolved by `OffthreadVideo` time mapping (master clock is main's fps).
- **iPhone rotation**: rotation-bake each video source on intake (known gotcha).
- **No `sub` but `editMode=compose`**: degrade to main-full (skill emits no pip).

## 15. Implementation surface

Key files: `editmodes/{compose,solo}.json`, `skills/cuerex-compose/SKILL.md`,
`templates/remotion/src/data/compositionData.ts`,
`templates/remotion/src/cuerex/layers/CompositionLayer.tsx`,
`templates/remotion/src/cuerex/layers/AudioTrackLayer.tsx`.

Changed surface: `src/cuerex/config.ts` (ProjectConfig:
`editMode`/`sources`/`sync`/`audioTrack`/`composer`, with legacy
`modeParams` and `sourceVideo` back-compat), `src/CuerexVideo.tsx`,
`skills/cuerex-init` (multi-source + Composer template intake),
`skills/cuerex-transcribe` & `cuerex-cut` (run on the selected speech source,
shift to master clock where needed), `ARCHITECTURE.md` (sources model,
Composer config, compositionData contract).

> **Note (current layout):** engine code referenced here as `src/config.ts` / `src/timeline.ts` / `src/layers/*` / `src/telop/*` now lives under **`src/cuerex/`**. `src/data/*` and `project-config.json` remain the project-specific surface. See ARCHITECTURE.md.
