// Sound effects (one-shots). `at` is an EDITED-timeline second.
// Generated/overwritten by /cuerex-se (assets live in public/se/).

export interface Se {
  id: string;
  at: number;
  src: string; // public/se/...
  volume?: number;
}

export const seData: Se[] = [
  { id: "se1", at: 0.3, src: "se/whoosh.mp3", volume: 0.7 },
  { id: "se2", at: 5.7, src: "se/pop.mp3", volume: 0.8 },
  { id: "se3", at: 13.5, src: "se/impact.mp3", volume: 0.6 },
];
