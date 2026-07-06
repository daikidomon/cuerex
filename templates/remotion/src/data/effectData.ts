// Video effects applied to the footage stack. Times are EDITED-timeline
// seconds. Written by /cuerex-effects (or by hand). Empty = no effects.
//
// Example:
// export const effectData: Effect[] = [
//   { id: "fx1", start: 12.4, end: 13.0, type: "punchIn", intensity: 0.6 },
//   { id: "fx2", start: 13.0, end: 15.5, type: "focusLines" },
// ];

import type { Effect } from "../cuerex/contracts";
export type { Effect, EffectType } from "../cuerex/contracts";

export const effectData: Effect[] = [];
