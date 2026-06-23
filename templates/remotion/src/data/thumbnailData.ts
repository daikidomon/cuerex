// Thumbnail / title-card content. Consumed by src/ThumbnailCard.tsx and rendered
// to a still PNG with `npx remotion still ThumbnailCard public/source/thumbnail.png`.
// Authored by /cuerex-thumbnail.

import type { ThumbnailData } from "../cuerex/contracts";
export type { ThumbnailData } from "../cuerex/contracts";

export const thumbnailData: ThumbnailData = {
  title: "タイトルをここに",
  subtitle: "サブタイトル",
  bg: "linear-gradient(160deg, #0d1b2a 0%, #1b263b 100%)",
  accent: "#ffd54f",
};
