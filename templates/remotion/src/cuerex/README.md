# Cuerex Runtime

This directory contains the shared Remotion runtime maintained by Cuerex.

- `config.ts` resolves `project-config.json` into render dimensions, theme,
  sources, clips, sync, and audio routing.
- `timeline.ts` maps between source time and edited time from `src/data/cutData.ts`.
- `layers/` renders the fixed Cuerex layer stack.
- `telop/` contains shared caption templates and animation helpers.

Generated project data lives outside this directory in `src/data/`, and project
settings live in `project-config.json`. Skills should rewrite those files rather
than changing runtime code.
