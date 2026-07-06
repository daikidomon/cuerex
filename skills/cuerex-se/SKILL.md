---
name: cuerex-se
description: Use when the user wants to add sound effects (SE) to a Cuerex video, punctuate beats with sounds like ピコーン/ドン/クスクス, or after /cuerex-image-gen. Claude maps each beat to an SE from the library and writes seData.ts. Triggers on "add sound effects", "add SE", "add ピコーン/sound at the punchlines".
---

# cuerex-se

## Purpose
Punctuate the edited timeline with sound effects from the SE library in
`public/se/`, written as `src/data/seData.ts`. SE play at a point in time (not a
range) and sit on the top audio layer.

## Inputs
- `src/data/telopData.ts` (beats, emphasis, timing).
- `src/data/insertImageData.ts` (image reveals are natural SE moments).
- `src/data/insertClipData.ts` (motion-clip entrances are natural SE moments; optional).
- The SE library files in `public/se/`.

## Steps
1. **Read** `telopData.ts`, `insertImageData.ts`, and `insertClipData.ts` (if
   present) to find beats worth accenting: surprises/reveals, emphasized points,
   image pop-ins, clip entrances, jokes.

2. **Map beat → SE (Claude).** Choose from the library by intent, e.g.:
   - surprise / reveal / realization → `ピコーン`
   - emphasis / impact / strong point → `ドン`
   - laugh / light / funny → `クスクス`
   Use the actual filenames present in `public/se/` (e.g. `se/pikoon.mp3`). Do
   not over-use SE; one accent per beat at most.

3. **Write `src/data/seData.ts`**, conforming to:
   ```ts
   export interface Se { id: string; at: number; src: string; volume?: number } // public/se/...
   export const seData: Se[] = [
     { id: "se1", at: 4.2, src: "se/pikoon.mp3", volume: 0.8 },
     { id: "se2", at: 12.9, src: "se/don.mp3" },
     // ...
   ];
   ```
   `at` is the edited-timeline second the SE fires; `src` is relative to
   `public/`. Set `volume` (0..1) where a sound needs taming.

## Output
- `src/data/seData.ts`.

## Next step
Optionally run `/cuerex-effects` to add video effects (reaction zooms, shake,
focus lines), then `/cuerex-render` to preview and render the final MP4.
