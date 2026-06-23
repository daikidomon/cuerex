#!/usr/bin/env python3
"""Prepare a versioned output slot for a Cuerex render.

Each render is kept as its own version under `out/` so previous exports are
never overwritten and you can always tell which edit state produced a given
MP4. Versions are sequential: v1, v2, v3, ... (max existing + 1).

What it does:
  1. Compute the next version N (highest existing `out/vN/` + 1, else 1).
  2. Create `out/vN/` and `out/vN/data/`.
  3. Snapshot the main data files at this point in time:
       - src/data/*.ts          -> out/vN/data/
       - project-config.json    -> out/vN/
       - transcript_fixed.json  -> out/vN/   (if present)
  4. Write `out/vN/manifest.json` (version, timestamp, mp4 path, files).
  5. Print the target MP4 path to stdout: `out/vN/final_vN.mp4`.

The render skill captures that path and renders into it, e.g.:

    OUT=$(python version_output.py)
    npx remotion render <CompositionId> "$OUT"

So the snapshot (the data that *will* be rendered) is taken right before the
render, keeping the MP4 and its source data together in one versioned folder.

Pure standard library — no external dependencies.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import sys
from datetime import datetime, timezone

VERSION_RE = re.compile(r"^v(\d+)$")

# Files snapshotted alongside each render, relative to the project root.
PROJECT_FILES = ["project-config.json", "transcript_fixed.json"]


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def die(msg: str, code: int = 1) -> "None":
    log(f"error: {msg}")
    sys.exit(code)


def next_version(out_dir: str) -> int:
    """Highest existing out/vN directory + 1 (1 if none)."""
    highest = 0
    if os.path.isdir(out_dir):
        for name in os.listdir(out_dir):
            m = VERSION_RE.match(name)
            if m and os.path.isdir(os.path.join(out_dir, name)):
                highest = max(highest, int(m.group(1)))
    return highest + 1


def snapshot_data(project: str, version_dir: str) -> list[str]:
    """Copy the current data files into version_dir; return relative paths copied."""
    copied: list[str] = []

    data_src = os.path.join(project, "src", "data")
    if os.path.isdir(data_src):
        data_dst = os.path.join(version_dir, "data")
        os.makedirs(data_dst, exist_ok=True)
        for name in sorted(os.listdir(data_src)):
            # .ts modules and .json data (e.g. telopData.json source-of-truth).
            if name.endswith(".ts") or name.endswith(".json"):
                shutil.copy2(os.path.join(data_src, name), os.path.join(data_dst, name))
                copied.append(os.path.join("data", name))

    for rel in PROJECT_FILES:
        src = os.path.join(project, rel)
        if os.path.isfile(src):
            shutil.copy2(src, os.path.join(version_dir, rel))
            copied.append(rel)

    return copied


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(
        description="Prepare a versioned out/vN slot and snapshot data before render.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument("--project", default=".", help="Project root (contains src/data, out/).")
    p.add_argument("--out", dest="out_dir", default=None, help="Output dir (default: <project>/out).")
    args = p.parse_args(argv)

    project = os.path.abspath(args.project)
    if not os.path.isdir(project):
        die(f"project directory not found: {project}")
    out_dir = os.path.abspath(args.out_dir) if args.out_dir else os.path.join(project, "out")

    version = next_version(out_dir)
    version_dir = os.path.join(out_dir, f"v{version}")
    os.makedirs(version_dir, exist_ok=True)

    copied = snapshot_data(project, version_dir)

    mp4_rel = os.path.join(f"v{version}", f"final_v{version}.mp4")
    mp4_path = os.path.join(out_dir, mp4_rel)

    manifest = {
        "version": version,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "mp4": os.path.basename(mp4_path),
        "files": copied,
    }
    with open(os.path.join(version_dir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    log(f"[version] v{version}: snapshotted {len(copied)} file(s) -> {version_dir}")
    # stdout = the path the render should write to (skill captures this).
    print(mp4_path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
