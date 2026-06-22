// Telop (字幕) data. Times are in EDITED-timeline seconds.
// Generated/overwritten by /cuerex-subtitles.

export type TelopTemplate =
  | "whiteBlue"
  | "whiteBlueV2" // main
  | "red"
  | "orangeGradient" // emphasis
  | "blackOnWhite"
  | "cruelNavy"
  | "purpleGradient"; // negative

export type TelopAnimation =
  | "none"
  | "slideIn"
  | "fadeOnly"
  | "slideFromLeft"
  | "fadeBlurFromBottom"
  | "slideLeftFadeBlur"
  | "fadeFromRight"
  | "fadeFromLeft"
  | "charByChar";

export interface Telop {
  id: string;
  start: number;
  end: number;
  text: string;
  template: TelopTemplate;
  animation: TelopAnimation;
}

export const telopData: Telop[] = [
  {
    id: "t1",
    start: 0.3,
    end: 3.2,
    text: "今日は動画編集を自動化する方法を紹介します",
    template: "whiteBlue",
    animation: "fadeBlurFromBottom",
  },
  {
    id: "t2",
    start: 5.7,
    end: 9.0,
    text: "ポイントはたった3つだけ！",
    template: "orangeGradient",
    animation: "slideIn",
  },
  {
    id: "t3",
    start: 13.5,
    end: 17.0,
    text: "もう手作業には戻れません",
    template: "cruelNavy",
    animation: "charByChar",
  },
];
