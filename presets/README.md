# Cuerex presets

A **preset** is a use-case-optimized bundle of defaults. The pipeline ships one
Remotion template; a preset layers on top of it as data — it sets the format and
a `theme` (caption defaults, sizing, safe areas) plus `pacing` hints, without
duplicating the template. `/cuerex-init` lets the user pick a preset and merges
its values into the new project's `project-config.json`.

Currently these are **official, plugin-bundled** presets only. To add one, drop
a new `<id>.json` here following the schema below; `/cuerex-init` discovers it
automatically.

## Schema

```jsonc
{
  "id": "insta-reels",                 // unique id, matches the filename
  "label": "Instagram Reels（縦・9:16）", // shown in the init picker
  "description": "...",                // one line, what this preset is for
  "format": "9:16",                    // "16:9" | "9:16" | "1:1"
  "fps": 30,
  "theme": {
    "telopDefaultTemplate": "whiteBlueV2", // default TelopTemplate (subtitles skill hint)
    "telopDefaultAnimation": "charByChar",  // default TelopAnimation (subtitles skill hint)
    "telopFontScale": 1.15,            // multiplier on the base caption font size
    "telopPosition": "center",         // "center" | "lowerThird"
    "safeArea": { "top": 0.14, "bottom": 0.20 }, // fraction of height kept clear of UI
    "segmentHeader": { "style": "chip" } // scene header: "bar" | "chip" | "pill"
  },
  "pacing": { "maxTelopChars": 16 }    // max chars per caption line (subtitles skill hint)
}
```

### What each field affects
- **`format` / `fps`** → composition dimensions (`src/cuerex/config.ts`, `FORMAT_PRESETS`).
- **`theme.telopFontScale`** → `baseFontSize` in `src/cuerex/config.ts` (all caption/title sizes derive from it).
- **`theme.telopPosition` + `theme.safeArea`** → caption placement in `TelopLayer`
  (`center` keeps text within the safe band; `lowerThird` anchors above the bottom safe margin).
  `safeArea.top` also sets the segment-header top margin.
- **`theme.segmentHeader.style`** → per-scene top label style in `SegmentTitleLayer`
  (`pill` = top-left, `chip` = top-center badge, `bar` = full-width top band).
  Default by orientation (portrait → `chip`, landscape → `pill`).
- **`theme.telopDefault*` / `pacing.maxTelopChars`** → hints the `/cuerex-subtitles`
  skill uses when authoring `telopData.ts` (default style, line length).

Anything not set falls back to the template's `DEFAULT_THEME` in `src/cuerex/config.ts`,
so a project with no preset still renders.
