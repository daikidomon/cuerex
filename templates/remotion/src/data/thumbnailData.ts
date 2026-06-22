// Thumbnail / title-card content. Consumed by src/ThumbnailCard.tsx and rendered
// to a still PNG with `npx remotion still ThumbnailCard public/source/thumbnail.png`.
// Authored by /cuerex-thumbnail.

export interface ThumbnailData {
  title: string;
  /** Optional per-line title with per-line color (overrides `title`).
   *  Each entry is one line; `color` defaults to `fg`. Use to brand part of the
   *  title (e.g. "Claude Code" in the Claude coral). */
  titleLines?: { text: string; color?: string }[];
  subtitle?: string;
  bg: string; // CSS color or gradient (e.g. "linear-gradient(...)")
  accent?: string; // accent color (bar + subtitle)
  fg?: string; // title text color (default "#ffffff"; use dark on a light bg)
  titleScale?: number; // multiplier on the title font size (default 1)
  image?: string; // optional background image, e.g. "public/images/bg.png"
  character?: string; // optional character image shown large below the title
  speech?: string; // speech-bubble text (the character "says" this)
}

export const thumbnailData: ThumbnailData = {
  title: "タイトルをここに",
  subtitle: "サブタイトル",
  bg: "linear-gradient(160deg, #0d1b2a 0%, #1b263b 100%)",
  accent: "#ffd54f",
};
