// Background music. `start` is an EDITED-timeline second at which the
// loop begins. Assets live in public/bgm/.

export interface Bgm {
  src: string; // public/bgm/...
  volume: number;
  start: number;
}

export const bgmData: Bgm[] = [
  { src: "bgm/upbeat-loop.mp3", volume: 0.18, start: 0 },
];
