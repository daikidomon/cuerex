#!/usr/bin/env python3
"""Guard the engine/template boundary (see ARCHITECTURE.md "Separation").

Fails (exit 1) if any of these hold:

  1. Engine purity — a file under templates/remotion/src/cuerex/** imports a
     *type* from the project-data zone (`import type { ... } from ".../data/..."`).
     The engine must take its contracts from src/cuerex/contracts.ts. Importing
     data *values* (e.g. `import { telopData } from "../../data/telopData"`) is
     allowed — that is the sanctioned "engine reads project data" direction.

  2. No tracked media — git must not track *.mov/mp4/mp3/wav/png/jpg/jpeg under
     the plugin repo (materials stay in each project, never in the template).

Usage:
    python scripts/check_boundary.py [--repo .]
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys

ENGINE_DIR = os.path.join("templates", "remotion", "src", "cuerex")
MEDIA_EXT = (".mov", ".mp4", ".mp3", ".wav", ".png", ".jpg", ".jpeg", ".m4a", ".aac")

# `import type ... from "<anything>/data/..."` (any number of ../).
TYPE_FROM_DATA = re.compile(r'import\s+type\b[^;]*?from\s+["\'][^"\']*\bdata/[^"\']*["\']')


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def check_engine_purity(repo: str) -> list[str]:
    """Return a list of violation strings (engine importing types from data)."""
    violations: list[str] = []
    engine_root = os.path.join(repo, ENGINE_DIR)
    if not os.path.isdir(engine_root):
        log(f"warn: engine dir not found ({ENGINE_DIR}); skipping purity check")
        return violations
    for dirpath, _dirs, files in os.walk(engine_root):
        for name in files:
            if not (name.endswith(".ts") or name.endswith(".tsx")):
                continue
            path = os.path.join(dirpath, name)
            with open(path, encoding="utf-8") as f:
                for i, line in enumerate(f, 1):
                    if TYPE_FROM_DATA.search(line):
                        rel = os.path.relpath(path, repo)
                        violations.append(f"{rel}:{i}: {line.strip()}")
    return violations


def check_no_tracked_media(repo: str) -> list[str]:
    """Return tracked media file paths (should be empty)."""
    try:
        out = subprocess.check_output(
            ["git", "-C", repo, "ls-files"], text=True
        )
    except (subprocess.CalledProcessError, FileNotFoundError) as exc:
        log(f"warn: could not run git ls-files ({exc}); skipping media check")
        return []
    return [p for p in out.splitlines() if p.lower().endswith(MEDIA_EXT)]


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Check the Cuerex engine/template separation boundary.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument("--repo", default=".", help="Plugin repo root.")
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    repo = os.path.abspath(args.repo)

    failed = False

    impure = check_engine_purity(repo)
    if impure:
        failed = True
        log("FAIL: engine imports types from the project-data zone "
            "(use src/cuerex/contracts.ts):")
        for v in impure:
            log(f"  {v}")
    else:
        log("ok: engine imports no types from src/data/")

    media = check_no_tracked_media(repo)
    if media:
        failed = True
        log("FAIL: media files are tracked in the plugin repo "
            "(keep materials in each project):")
        for m in media:
            log(f"  {m}")
    else:
        log("ok: no media tracked in the plugin repo")

    if failed:
        log("\nboundary check FAILED")
        return 1
    log("\nboundary check passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
