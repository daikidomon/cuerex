> 🌐 Language: **English** | [日本語](./TELOP_EFFECT_CATALOG.ja.md)

# Telop & Effect Catalog

The built-in registry of telop templates (28), telop animations (19), and
video effects (15). Use the IDs as-is in `telopData.json` / `effectData.ts`.

**Edit-pattern recipes (39 proven combos)** built from these parts live in
`presets/patterns.json`, documented in [EDIT_PATTERNS.md](./EDIT_PATTERNS.md)
(the JP/US/UK/EU pattern compendium).

Generate browsable sample videos with `python3 scripts/render_catalog.py`,
then open `catalog/index.html` to use it as a public "frequently used
templates" collection. The output is gitignored; upload only `catalog/` to
R2 / Pages when publishing.

Registries:

- Templates: `templates/remotion/src/cuerex/telop/templates.tsx`
- Template metadata: `templates/remotion/src/cuerex/telop/registry.json`
  / `registry.ts`
- Animations: `templates/remotion/src/cuerex/telop/animations.ts`
- Effects: `templates/remotion/src/cuerex/effects/effects.tsx`
- Font stacks: `templates/remotion/src/cuerex/telop/fonts.ts`
- Types (source of truth): `templates/remotion/src/cuerex/contracts.ts`

## Telop templates

### Business / explainer

Trust and readability first; few colors, minimal motion.

| ID | Look | Font | Suggested animation |
|---|---|---|---|
| `bizNavyBand` | Navy band, white text, gold accent bar | Gothic | `fadeOnly` |
| `bizWhiteBand` | White band, black text, navy accent bar | Gothic | `slideFromLeft` |
| `markerYellow` | Black text on a highlighter-pen yellow band | Gothic | `wipeRight` |
| `bizBlackBand` | Translucent black band + white text (full-caption staple) | Gothic | `fadeOnly` |
| `whiteBlue` | White text, blue stroke (legacy main) | Gothic | `fadeOnly` |
| `whiteBlueV2` | Blue box, white text (legacy main) | Gothic | `fadeOnly` |
| `blackOnWhite` | White cushion, black text | Gothic | `fadeOnly` |

### News / lower thirds

| ID | Look | Font | Suggested animation |
|---|---|---|---|
| `newsLowerThird` | Blue gradient band, yellow top line | Gothic | `slideFromLeft` / `wipeRight` |
| `breakingRed` | Red band, white text (breaking news) | Gothic | `zoomPunch` |

### Variety / entertainment (TV-style)

TV emotion color code: yellow = quip, red = anger/strong emphasis,
blue = negative, warm colors = happy.

| ID | Look | Font | Suggested animation |
|---|---|---|---|
| `varietyYellow` | Yellow text, black stroke (the classic quip color) | Extra-bold gothic | `popIn` |
| `varietyDouble` | White text, black + yellow double stroke (袋文字) | Extra-bold gothic | `popIn` |
| `popShadow` | White text, black stroke, hard blue offset shadow | Extra-bold gothic | `dropIn` |
| `hammerCallout` | Yellow card, black text, black frame for piko-hammer callouts | Extra-bold gothic | `none` |
| `varietyWhite` | White text, black stroke (legacy) | Extra-bold gothic | `popIn` |
| `varietyPink` | Pink text, white stroke (legacy) | Extra-bold gothic | `popIn` |
| `red` | Red text, white stroke (anger / strong quip) | Gothic | `zoomPunch` |
| `orangeGradient` | Orange gradient (emphasis) | Gothic | `zoomPunch` |
| `cruelNavy` | Navy cushion, pale blue text (negative, legacy) | Gothic | `fadeOnly` |
| `purpleGradient` | Purple gradient (negative, legacy) | Gothic | `fadeOnly` |

### Cool / cinematic / gaming

| ID | Look | Font | Suggested animation |
|---|---|---|---|
| `coolMincho` | White mincho, wide tracking (cinematic vlog staple) | Mincho | `blurIn` |
| `cinemaSubtitle` | Small, thin, wide tracking (film subtitle) | Thin gothic | `tracking` / `fadeOnly` |
| `neonCyan` | Cyan neon glow (gaming / night) | Gothic | `fadeOnly` |
| `glitchRGB` | White text with RGB-shift fringes | Gothic | `shake` |
| `luxuryGold` | Gold gradient mincho (luxury) | Mincho | `blurIn` / `tracking` |

### Cute / pop

| ID | Look | Font | Suggested animation |
|---|---|---|---|
| `cuteMaruPink` | Pink text, thick white + pale pink double stroke | Rounded gothic | `charBounce` / `popIn` |
| `cafeBrown` | Cream cushion, brown text (café style) | Rounded gothic | `popIn` |
| `cutePop` | White text, thick pink stroke | Rounded gothic | `popIn` / `pulse` |
| `handwriting` | Handwriting-style white text (Klee) | Handwriting | `fadeOnly` / `charByChar` |

## Telop animations

| ID | Motion | Fits |
|---|---|---|
| `none` | Hard cut-in, no animation | Tempo-first, business/news |
| `fadeOnly` | Fade in/out | Calm narration |
| `slideIn` | Slide up from below | General |
| `slideFromLeft` / `fadeFromLeft` | Enter from the left | Bands, transitions |
| `fadeFromRight` | Enter from the right | Transitions |
| `fadeBlurFromBottom` | From below + blur | Soft emphasis |
| `slideLeftFadeBlur` | From left + blur | Soft transitions |
| `charByChar` | Per-character fade (typewriter) | Storytelling, quotes, horror |
| `popIn` | Bounce-in | The variety/cute staple |
| `dropIn` | Drops from above, lands with a bounce | Quips, punchlines |
| `zoomPunch` | Big→small "don!" reveal | Emphasis words, breaking |
| `shake` | Continuous tremble | Fear, anger, cold |
| `rotateIn` | Rotates in | Variety |
| `blurIn` | Blur→sharp | Cinematic |
| `wipeRight` | Masked reveal left→right | News bands, marker |
| `tracking` | Letter-spacing settles in | Cinematic titles |
| `pulse` | Continuous soft pulsing | Cute emphasis |
| `charBounce` | Per-character hop reveal | Cute, kids |

Example in `telopData.json`:

```json
{ "id": "t1", "start": 0.0, "end": 2.6, "text": "まさかの神展開!?",
  "template": "varietyDouble", "animation": "popIn" }
```

## Video effects

Applied to the footage stack (not captions) by the `VideoEffects` layer,
driven by `src/data/effectData.ts` in edited-timeline seconds.
`intensity` is 0..1 (default 0.5).

| ID | Effect | Genre affinity | Suggested length |
|---|---|---|---|
| `zoomIn` | Slow push-in (Ken Burns) | Business, vlog | 2–6s |
| `zoomOut` | Slow pull-back | Business, vlog | 2–6s |
| `punchIn` | Quick reaction zoom | Variety | 1–3s |
| `shake` | Camera shake (impact / laughter) | Variety, gaming | 0.5–1.5s |
| `flashWhite` | White flash (accent / pseudo-transition) | Entertainment | 0.2–0.4s |
| `flashBlack` | Black dip | General | 0.2–0.5s |
| `vignette` | Darkened corners (cinematic) | Cool, vlog | whole scene |
| `monochrome` | Grayscale (flashback / despair gag) | Variety, vlog | whole scene |
| `sepia` | Sepia (memories / retro) | Vlog | whole scene |
| `blur` | Full-frame blur (scene change / dream) | General | 0.5–2s |
| `dreamGlow` | Soft bloom (emotional / beauty) | Cute, vlog | whole scene |
| `glitch` | Digital glitch | Gaming, cool | 0.3–1s |
| `focusLines` | Manga focus lines (集中線) | Variety, gaming | 1–3s |
| `sparkle` | Twinkling particles | Cute, beauty | 1–4s |
| `lightLeak` | Film light leak | Emotional vlog | 1–3s |

Example in `effectData.ts`:

```ts
export const effectData: Effect[] = [
  { id: "fx1", start: 12.4, end: 13.0, type: "punchIn", intensity: 0.6 },
  { id: "fx2", start: 13.0, end: 15.5, type: "focusLines" },
  { id: "fx3", start: 30.0, end: 30.3, type: "flashWhite" }, // pseudo-transition at a cut
];
```

> Cross-clip transitions (wipes, zoom transitions) are not implemented yet;
> a short `flashWhite` / `flashBlack` / `blur` at the cut point is the
> current substitute.

## Font stacks

Defined in `telop/fonts.ts` — macOS system fonts first, Google-Fonts fallbacks.

| Constant | Stack | Genre |
|---|---|---|
| `FONT_GOTHIC` | Hiragino Kaku Gothic → Noto Sans JP | Business, variety, news |
| `FONT_MARU` | Hiragino Maru Gothic → Zen Maru Gothic | Cute, pop |
| `FONT_MINCHO` | Hiragino Mincho → Noto Serif JP | Cool, luxury |
| `FONT_HANDWRITING` | Klee (ships with macOS) | Handwriting, essay |
| `FONT_THIN_GOTHIC` | Hiragino Sans light weights | Film subtitles |

## Generating the sample catalog

```bash
python3 scripts/render_catalog.py            # all 101 clips + GIFs + index.html
python3 scripts/render_catalog.py --index-only
python3 scripts/render_catalog.py --only effect
python3 scripts/render_catalog.py --skip-gif
```

Output: `catalog/{telop,animation,effect}/<ID>.mp4`, representative GIFs in
`catalog/gif/`, and the gallery page `catalog/index.html`. `--index-only`
rewrites the public page without re-rendering clips.
