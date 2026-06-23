// Telop (字幕) data. Times are in EDITED-timeline seconds.
//
// The data lives in telopData.json (the source of truth, edited by the cuerex
// GUI editor and overwritten by /cuerex-subtitles). This thin module re-exports
// it with types so the Remotion composition reads it exactly as before.

import type { Telop } from "../cuerex/contracts";
import telopJson from "./telopData.json";
export type { Telop, TelopTemplate, TelopAnimation } from "../cuerex/contracts";

export const telopData: Telop[] = telopJson as Telop[];
