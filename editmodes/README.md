# Cuerex edit modes

An **edit mode** defines the *source structure* and *how the sources composite* —
the third axis alongside `format` (dimensions) and `preset` (styling). It is
passed at edit time and persisted as `editMode` in `project-config.json`.

Each mode is an official, plugin-bundled `<id>.json` declaring:

| field | meaning |
|-------|---------|
| `id` / `label` / `description` | identity (shown in the init picker) |
| `requires` | source slots that must be provided (subset of `main`/`sub`/`audio`) |
| `optional` | source slots that may be provided |
| `audioTrack` | default audio routing: `"audio"` (external file) / `"sub"` / `"main"` |
| `decisionSkill` | the skill that generates `src/data/compositionData.ts` (`null` = none) |
| `params` | mode defaults, merged over by `project-config.json.modeParams` |

All modes emit the same `compositionData` contract (see
`templates/remotion/src/data/compositionData.ts`), so the renderer and the
`cuerex-editor` refinement layer are shared. Adding a mode = adding a new
first-draft generator, not new render code. See `docs/COMPOSE_DESIGN.md`.

## Bundled modes

- **`solo`** — single source, full frame (backward-compatible default).
- **`compose`** — main full + sub persistent pip + a single audio track.

> Audio note: `compose`'s manifest default `audioTrack` is `"audio"` (separate
> narration file). When the **sub video itself carries the narration** (e.g. a
> screen recording for `main` + a performer/narration video for `sub`), set
> `audioTrack: "sub"` in `project-config.json` — `/cuerex-init` does this when
> you say the sub video holds the audio and no separate audio file is given.

Future modes (`screencast`, `vlog`, `dualcam`) reuse this exact framework.
