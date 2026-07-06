# Cuerex Runtime

This directory contains the shared Remotion runtime maintained by Cuerex.

- `config.ts` resolves `project-config.json` into render dimensions, theme,
  sources, clips, sync, audio routing, and Composer template params. The theme
  is normally produced by merging a platform common template and a content style
  template from `presets/`.
- `timeline.ts` maps between source time and edited time from `src/data/cutData.ts`.
- `layers/` renders the fixed Cuerex layer stack.
- `telop/` contains shared caption templates, discovery metadata
  (`registry.json`), and animation helpers.

Caption placement is data-driven. `theme.telopY`, when present, fixes the
caption center to a platform-safe vertical position; otherwise `telopPosition`
and `safeArea` provide the legacy center/lower-third behavior.

Generated project data lives outside this directory in `src/data/`, and project
settings live in `project-config.json`. Skills should rewrite those files rather
than changing runtime code.
