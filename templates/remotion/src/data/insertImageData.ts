// Inserted images/B-roll overlays. Times in EDITED-timeline seconds.
// Generated/overwritten by /cuerex-image-gen (assets land in public/images/).

import type { TelopAnimation } from "./telopData";

export interface InsertImage {
  id: string;
  start: number;
  end: number;
  src: string; // public/images/...
  widthPct: number; // 0..1 of composition width
  position: "center" | "top" | "bottom" | "topRight" | "bottomRight";
  animation?: TelopAnimation;
}

export const insertImageData: InsertImage[] = [
  {
    id: "img1",
    start: 1.0,
    end: 4.5,
    src: "images/intro-diagram.png",
    widthPct: 0.42,
    position: "topRight",
    animation: "fadeFromRight",
  },
  {
    id: "img2",
    start: 6.0,
    end: 10.5,
    src: "images/three-points.png",
    widthPct: 0.55,
    position: "center",
    animation: "fadeBlurFromBottom",
  },
];
