# Cuerex Templates And Presets

Cuerex separates two concerns that used to be bundled into one `preset`:

- **Common templates** (`presets/common/*.json`) define platform/layout rules:
  format, fps, safe areas, caption font scale, caption width, and caption
  placement that should be reused for Instagram Reels, TikTok, YouTube Shorts,
  YouTube landscape, etc.
- **Style templates** (`presets/styles/*.json`) define content-specific visual
  style: caption color/template, animation, segment-title style, and pacing for
  formats such as skit, explainer, business talk, or simple feed videos.

Legacy bundled presets in `presets/*.json` still exist as combined presets for
backward compatibility. New projects should record both `commonTemplate` and
`styleTemplate`, then store the merged output in `project-config.json`.

**Edit-pattern recipes** (`presets/patterns.json`) are a third, independent
registry: proven telop × effect × SE combos with beat-relative timings, used
by `/cuerex-subtitles` `/cuerex-effects` `/cuerex-se`. They are not merged
into `project-config.json` — skills read them directly. Docs:
`docs/EDIT_PATTERNS.md`; samples: `scripts/render_catalog.py --only pattern`.

## Merge Order

When creating a project, merge in this order:

1. Template defaults from `src/cuerex/config.ts`.
2. The chosen common template.
3. The chosen style template.
4. Explicit project/user overrides.

Common templates own platform safety (`format`, `safeArea`, `telopY`,
`telopMaxWidthPct`). Style templates should avoid overriding those unless the
project explicitly needs a custom layout.

## Common Template Schema

```jsonc
{
  "id": "youtube-shorts",
  "kind": "common",
  "label": "YouTube Shorts 共通（9:16）",
  "description": "...",
  "platform": "youtube-shorts",
  "format": "9:16",
  "fps": 30,
  "theme": {
    "telopFontScale": 0.92,
    "telopPosition": "center",
    "telopY": 0.58,
    "telopMaxWidthPct": 0.9,
    "safeArea": { "top": 0.12, "bottom": 0.18 }
  },
  "pacing": { "maxTelopChars": 16 }
}
```

## Style Template Schema

```jsonc
{
  "id": "variety-skit",
  "kind": "style",
  "label": "バラエティ / コント",
  "description": "...",
  "theme": {
    "telopDefaultTemplate": "varietyWhite",
    "telopDefaultAnimation": "fadeOnly",
    "segmentHeader": { "style": "eraYellow" }
  },
  "pacing": { "maxTelopChars": 14 }
}
```

## Runtime Fields

- `format` / `fps` → composition dimensions and timing.
- `theme.telopFontScale` → base caption size.
- `theme.telopPosition` → legacy placement mode: `center` or `lowerThird`.
- `theme.telopY` → absolute caption center Y as a fraction of frame height. When
  set, it takes priority over `telopPosition`; this is how platform common
  templates lock captions away from app UI.
- `theme.telopMaxWidthPct` → max caption width as a fraction of frame width.
- `theme.safeArea` → top/bottom UI-safe zones used by captions, segment titles,
  and Composer PIP placement.
- `theme.segmentHeader.style` → scene header style (`bar`, `chip`, `pill`,
  `terminal`, `eraYellow`).
- `theme.telopDefault*` / `pacing.maxTelopChars` → authoring hints for
  `/cuerex-subtitles`.

Anything not set falls back to `DEFAULT_THEME` in `src/cuerex/config.ts`, so a
project with no templates still renders.
