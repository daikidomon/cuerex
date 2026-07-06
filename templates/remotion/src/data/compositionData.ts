// Video composition timeline: when, which source, in what box.
// Times are EDITED-timeline seconds. Generated from a Composer template
// by /cuerex-compose. See docs/COMPOSE_DESIGN.md.
//
// Empty array => CompositionLayer falls back to "main" full for the whole
// timeline (same as the legacy single-source behavior).

import type { CompositionSegment } from "../cuerex/contracts";
export type { Slot, Box, Region, CompositionSegment } from "../cuerex/contracts";

export const compositionData: CompositionSegment[] = [];
