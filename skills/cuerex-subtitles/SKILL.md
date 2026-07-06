---
name: cuerex-subtitles
description: Use when the user wants subtitles, telops, or captions for a Cuerex video, styled captions with animations, or section titles, or after /cuerex-cut. Claude splits speech into meaning units and assigns each a telop template and animation, on the edited timeline. Triggers on "add subtitles/telops/captions", "make the captions", "style the text".
---

# cuerex-subtitles

## Purpose
Author on-screen text. Claude splits the kept speech into short meaning units,
assigns each a visual **template** and an **animation**, maps the source times
onto the **edited timeline**, and writes `src/data/telopData.json` (the source of
truth; `telopData.ts` re-exports it) plus `src/data/segmentTitleData.ts`
(section/topic titles).

## Inputs
- `transcript_fixed.json` (source-time text + word timings).
- `src/data/cutData.ts` (to map source → edited time).
- `src/cuerex/timeline.ts` provides the `sourceToEdited(t)` conversion concept.
- `project-config.json` — read `commonTemplate`, `styleTemplate`, `theme`, and
  `pacing`. The common template controls platform-safe placement (`safeArea`,
  `telopY`, `telopMaxWidthPct`, font scale); the style template controls caption
  colors/templates, animations, segment-title style, and pacing. If absent, use
  judgment sized to the format.

## Telop templates (28)
From the `TelopTemplate` contract, organized by genre — full visual catalog
with recommended pairings in `docs/TELOP_EFFECT_CATALOG.md`; discovery metadata
lives in `src/cuerex/telop/registry.json` (sample videos:
`python3 scripts/render_catalog.py` → `catalog/index.html`):
- **business/explainer:** `bizNavyBand`, `bizWhiteBand`, `markerYellow`
  (highlighter emphasis), `bizBlackBand`, `whiteBlue`, `whiteBlueV2`,
  `blackOnWhite`
- **news:** `newsLowerThird`, `breakingRed`
- **variety (emotion colors — yellow=quip, red=anger, warm=happy):**
  `varietyYellow`, `varietyDouble` (袋文字), `popShadow`, `hammerCallout`
  (piko-hammer solution card), `varietyWhite`, `varietyPink`, `red`,
  `orangeGradient`
- **negative:** `cruelNavy`, `purpleGradient`
- **cool/cinematic:** `coolMincho`, `cinemaSubtitle`, `neonCyan`, `glitchRGB`,
  `luxuryGold`
- **cute/pop:** `cuteMaruPink`, `cafeBrown`, `cutePop`, `handwriting`

## Telop animations (19)
From the `TelopAnimation` contract:
- **calm:** `none`, `fadeOnly`, `slideIn`, `slideFromLeft`, `fadeFromLeft`,
  `fadeFromRight`, `fadeBlurFromBottom`, `slideLeftFadeBlur`
- **punchy (variety):** `popIn` (bounce), `dropIn`, `zoomPunch`, `rotateIn`,
  `shake` (tremble)
- **cinematic:** `blurIn`, `tracking`, `wipeRight`, `charByChar` (typewriter)
- **cute:** `charBounce` (per-char hop), `pulse`

## Steps
1. Read `transcript_fixed.json`, `src/data/cutData.ts`, and `project-config.json`
   (`theme` + `pacing`).

2. **Split into meaning units (Claude).** Break the kept speech into short,
   readable telop lines (typically a clause/breath group). Keep each line within
   `pacing.maxTelopChars` (e.g. ~14 for `variety-skit`, ~30 for
   `business-talk`); if absent, size to the format — shorter lines for 9:16.
   Each unit gets a start/end derived from the word timings. Placement fields
   (`theme.telopPosition`, `theme.telopY`, `theme.telopMaxWidthPct`, `safeArea`)
   are applied at render time by the common template, so do not encode placement
   into individual telop records.

3. **Map source → edited time.** For each unit, convert its source start/end to
   edited-timeline seconds using `cutData` (drop or split any unit that straddles
   a removed region). **All telop times are edited-timeline seconds.**

4. **Assign template + animation (Claude).** Default to the style template's
   `theme.telopDefaultTemplate` / `theme.telopDefaultAnimation` for ordinary
   narration, then vary by intent: key/positive points → `emphasis`; problems,
   warnings, negative framing → `negative`. Pick an animation that fits the beat
   (e.g. `charByChar` for a punchy reveal, `fadeOnly`/`none` for calm narration,
   `slideFromLeft`/`fadeFromRight` for transitions). For recognizable beats
   (quips, punchlines, flashbacks, chapter changes, hooks), use the proven
   telop combos from `<plugin>/presets/patterns.json` (e.g. a strong quip →
   `varietyDouble` × `zoomPunch`); `/cuerex-effects` will layer the matching
   footage effects on the same beats. Guide: `docs/EDIT_PATTERNS.md`.

5. **Write `src/data/telopData.json`** (the source of truth). `telopData.ts` is a
   thin module that imports this JSON and re-exports it with types — do **not**
   edit the `.ts`; only write the `.json` array:
   ```json
   [
     { "id": "t1", "start": 0.0, "end": 2.6, "text": "...", "template": "whiteBlue", "animation": "fadeOnly" },
     { "id": "t2", "start": 2.6, "end": 5.1, "text": "...", "template": "red",       "animation": "charByChar" }
   ]
   ```
   Each entry conforms to the `Telop` contract (so the GUI editor's Zod gate and
   the Remotion composition agree):
   ```ts
   export interface Telop {
     id: string; start: number; end: number; text: string;
     template: TelopTemplate; animation: TelopAnimation;
   }
   ```
   > The GUI editor (cuerex-editor) reads/writes the same `telopData.json`; keeping
   > JSON as the truth lets both the skill and the editor edit telops without TS
   > serialization. Older projects that still ship a fat `telopData.ts` are migrated
   > to `.json` + thin `.ts` automatically on first open in the editor.

6. **Write `src/data/segmentTitleData.ts`** — the **per-scene header** shown at the
   top (separate from the bottom telops). For a persistent "current scene" label,
   set each entry's `start/end` to span the **whole scene** (e.g. a clip's edited
   range); for a brief title, use a short window. Use a concise scene label:
   ```ts
   export interface SegmentTitle { id: string; start: number; end: number; text: string }
   export const segmentTitleData: SegmentTitle[] = [
     { id: "s2", start: 6.7,  end: 18.6, text: "/init" },        // spans the ① scene
     { id: "s3", start: 18.6, end: 28.0, text: "プランモード" },  // spans the ② scene
     // ...
   ];
   ```
   Times are edited-timeline seconds. The **visual style is themed**
   (`theme.segmentHeader.style`: `pill`/`chip`/`bar`/`terminal`/`eraYellow`,
   set by the style template and overridable per project) — you only choose the
   text and timing here.

## Output
- `src/data/telopData.json` (truth; `telopData.ts` re-exports it).
- `src/data/segmentTitleData.ts`.

## Next step
Run `/cuerex-image-gen` to generate and place insert images.
