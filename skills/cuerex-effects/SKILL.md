---
name: cuerex-effects
description: Use when the user wants video effects on a Cuerex video — reaction zooms, camera shake, flashes, focus lines (集中線), vignette, monochrome flashback, glitch, sparkle — or after /cuerex-se. Claude maps beats to effects from the built-in registry and writes effectData.ts. Triggers on "add effects", "punch in on the reaction", "shake the screen", "集中線を入れて", "make it cinematic".
---

# cuerex-effects

## Purpose
Accent the edited timeline with video effects applied to the footage stack
(zoom, shake, flash, manga focus lines, color grades, particles), written as
`src/data/effectData.ts`. Effects are rendered by the `VideoEffects` layer
below captions, so telops stay clean. Full catalog with genre affinity and
suggested lengths: `docs/TELOP_EFFECT_CATALOG.md` (sample videos:
`python3 scripts/render_catalog.py` → `catalog/index.html`).

## Effect types (15)
From the `EffectType` contract:
- **camera moves:** `zoomIn` / `zoomOut` (slow Ken Burns, 2–6s),
  `punchIn` (quick reaction zoom, 1–3s), `shake` (impact/laughter, 0.5–1.5s)
- **flashes:** `flashWhite`, `flashBlack` (0.2–0.5s; also work as a
  pseudo-transition placed across a cut point)
- **grades (scene-length):** `vignette`, `monochrome` (flashback/despair gag),
  `sepia`, `dreamGlow`
- **accents:** `blur` (scene change/dream), `glitch` (gaming/cool),
  `focusLines` (集中線), `sparkle` (cute/beauty), `lightLeak` (emotional vlog)

## Inputs
- `src/data/telopData.json` (beats, emphasis, timing).
- `src/data/seData.ts` (SE hits are natural effect moments; optional).
- `project-config.json` — `styleTemplate` hints the genre (variety → punchy
  effects; cool-vlog → grades; cute-pop → sparkle).
- **`<plugin>/presets/patterns.json`** — the edit-pattern (recipe) registry:
  proven telop × effect × SE combos with relative timings (`atSec` from the
  beat). Human guide: `docs/EDIT_PATTERNS.md`.

## Steps
1. **Read** `telopData.json` (and `seData.ts` if present) to find beats worth
   accenting: reactions, reveals, punchlines, emotional shifts, scene changes.
   If a `/cuerex-watch` pack exists (`work/watch/<name>/`), check its grids —
   reactions, reveals, and scene changes are visual events, so anchor effects
   to what is actually on screen rather than guessing from text.

2. **Map beat → pattern or effect (Claude).** Prefer a pattern from
   `presets/patterns.json` when the beat matches its `when` (e.g. a punchline
   → `reaction-don` places `punchIn` + `shake` + `focusLines` with the right
   offsets; a flashback → `kaisou`). Offset each pattern effect's `atSec` by
   the beat time. Fall back to single effects for beats no pattern covers:
   - surprise / reaction → `punchIn` (+ `focusLines` right after)
   - impact / laughter → `shake`
   - flashback / despair gag → `monochrome` over the scene
   - emotional / soft → `dreamGlow`, `lightLeak`, `sparkle`
   - scene change on a cut → short `flashWhite` / `flashBlack` / `blur`
   Use effects sparingly — one accent per beat; scene-length grades at most
   one at a time; big patterns (`reaction-don`) 1–2 times per 10 minutes.

3. **Write `src/data/effectData.ts`**, conforming to the `Effect` contract:
   ```ts
   export const effectData: Effect[] = [
     { id: "fx1", start: 12.4, end: 13.0, type: "punchIn", intensity: 0.6 },
     { id: "fx2", start: 13.0, end: 15.5, type: "focusLines" },
     { id: "fx3", start: 30.0, end: 30.3, type: "flashWhite" },
   ];
   ```
   Times are edited-timeline seconds. `intensity` is 0..1 (default 0.5).
   Overlapping effects compose (e.g. `vignette` under a `punchIn`).

## Output
- `src/data/effectData.ts`.

## Next step
Run `/cuerex-render` to preview in Remotion Studio and render the final MP4.
