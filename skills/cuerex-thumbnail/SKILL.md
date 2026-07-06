---
name: cuerex-thumbnail
description: Use when the user wants a thumbnail / opening title card at the START of a Cuerex video — a cover image shown for the first few seconds (which also serves as the first-frame thumbnail). Authors a title card, renders it to a still PNG with Remotion, and places it as the first (image) clip of the base timeline. Triggers on "add a thumbnail", "opening card", "cover image at the start", "サムネを冒頭に".
---

# cuerex-thumbnail

## Purpose
Add a **static cover card at the very beginning** of the video (e.g. 2–3s,
silent). It doubles as the upload thumbnail (it's the first frame). The card is
**generated**, not hand-made: a Remotion `ThumbnailCard` composition is rendered
to a PNG and used as the **first image clip** of the base timeline (see
ARCHITECTURE.md ## Clip sequence). For a *moving* thumbnail, see the HyperFrames
variant at the end.

## Inputs
- `project-config.json` (`format`, `clips`).
- `src/data/thumbnailData.ts` (the card content) and `src/ThumbnailCard.tsx`
  (ships with the template; registered as a `<Composition id="ThumbnailCard">`).

## Steps
1. **Author the card content** in `src/data/thumbnailData.ts`:
   ```ts
   export const thumbnailData: ThumbnailData = {
     title: "Claude Code\n絶対使うべき5選", // "\n" => line break
     subtitle: "コード書けなくてもOK",
     bg: "linear-gradient(160deg, #0b132b 0%, #3a506b 100%)",
     accent: "#ffd166",
     // image: "public/images/bg.png"  // optional background photo
   };
   ```
   Keep the title short and punchy (it's a hook). Match the project's vibe/style template.

2. **Render the card to a still PNG** at the project's dimensions:
   ```bash
   npx remotion still ThumbnailCard public/source/thumbnail.png
   ```
   (`ThumbnailCard` uses `resolved.width/height`, so it matches 9:16 / 16:9 / 1:1.)

3. **Register it as the first image clip** in `project-config.json` `clips`:
   ```jsonc
   "clips": [
     { "id": "thumb", "src": "public/source/thumbnail.png", "type": "image", "durationSec": 2.5 },
     { "id": "001", "src": "public/source/001.mp4" }
     // ...
   ]
   ```
   `type: "image"` → rendered as a full-screen still (no audio); `durationSec` is
   the card length.

4. **Prepend it to the timeline** in `src/data/cutData.ts`:
   ```ts
   { clipId: "thumb", sourceStart: 0, sourceEnd: 2.5, reason: "サムネイルカード" },
   ```
   (as the FIRST segment). **The card shifts the edited timeline by `durationSec`**,
   so if telops/composition were already authored, add `durationSec` to every
   `start`/`end` in `telopData.ts` (and `compositionData.ts`). If you run
   `/cuerex-subtitles` afterward, it authors on the already-shifted timeline and
   no shift is needed.

5. **Re-render** (`/cuerex-render`) and confirm: the card shows full-screen and
   silent for the first `durationSec`, then the footage begins.

## Output
- `src/data/thumbnailData.ts` (card content), `public/source/thumbnail.png`.
- `clips` entry + leading `cutData` segment.

## Moving thumbnail (HyperFrames variant)
For an animated opening card, author it as HTML and render to MP4 with
HyperFrames (same flow as `/cuerex-clip-gen`), then register it as the first
**video clip** (`type` omitted, no image clip needed). Mute or include its own
audio as desired.

## Next step
`/cuerex-render` to export. The first frame is your thumbnail.
