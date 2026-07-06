// Genre-oriented Japanese font stacks for telop templates.
//
// All stacks lead with macOS system fonts (the usual render environment) and
// fall back to Google-font / Windows names so the same template degrades
// gracefully elsewhere. Templates pick a stack by role, not by raw font name —
// see docs/TELOP_EFFECT_CATALOG.md for the genre mapping.

/** Bold gothic — the all-round telop font (business, variety, news). */
export const FONT_GOTHIC =
  '"Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';

/** Rounded gothic — cute / pop / soft content. */
export const FONT_MARU =
  '"Hiragino Maru Gothic ProN", "Zen Maru Gothic", "M PLUS Rounded 1c", "Yu Gothic", sans-serif';

/** Mincho (serif) — cool / cinematic / luxury looks. */
export const FONT_MINCHO =
  '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif';

/** Handwriting-flavored — casual notes, cute accents. Klee ships with macOS. */
export const FONT_HANDWRITING =
  '"Klee", "Klee One", "YuKyokasho", "Hiragino Maru Gothic ProN", cursive, sans-serif';

/** Plain gothic for understated captions (cinema subtitles). */
export const FONT_THIN_GOTHIC =
  '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif';
