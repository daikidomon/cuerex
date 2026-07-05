#!/usr/bin/env python3
"""Build a "watch pack" from a video so Claude can look at the footage:
scene-aware keyframes (named by source seconds), 3x3 contact-sheet grids with
timestamp labels, and a MANIFEST.txt that inlines the existing Cuerex
transcript as timed text.

Frame extraction/dedup/grid approach adapted from claude-real-video
(https://github.com/HUANGCHIHHUNGLeo/claude-real-video), MIT License,
Copyright (c) HUANGCHIHHUNGLeo. Download/transcription paths dropped;
timestamped naming, orientation-aware scaling, and Cuerex transcript
inlining added.

Usage:
  python watch_video.py --input public/source/main.mp4 --out work/watch/main \
      --transcript transcript_fixed.json --why "spot retakes and visual beats"

Requires ffmpeg/ffprobe on PATH and Pillow. Progress goes to stderr; stdout is
a single JSON object: {"manifest", "grids", "framesDir", "frameCount",
"duration"}.
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys


def progress(msg: str) -> None:
    print(f"[watch_video] {msg}", file=sys.stderr)


def die(msg: str) -> None:
    print(f"watch_video.py: error: {msg}", file=sys.stderr)
    sys.exit(1)


def _run(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True)


def mmss(t: float) -> str:
    return f"{int(t // 60):02d}:{t % 60:04.1f}"


# --- probing ------------------------------------------------------------------

def probe(video: str) -> dict:
    r = _run(["ffprobe", "-v", "error", "-select_streams", "v:0",
              "-show_entries", "stream=width,height,avg_frame_rate",
              "-show_entries", "format=duration",
              "-of", "json", video])
    if r.returncode != 0:
        die(f"ffprobe failed on {video}: {r.stderr.strip().splitlines()[-1] if r.stderr.strip() else 'unknown error'}")
    data = json.loads(r.stdout)
    stream = (data.get("streams") or [{}])[0]
    try:
        num, den = stream.get("avg_frame_rate", "25/1").split("/")
        fps = float(num) / float(den) if float(den) else 25.0
    except (ValueError, ZeroDivisionError):
        fps = 25.0
    return {
        "duration": float(data.get("format", {}).get("duration", 0.0)),
        "fps": fps,
        "width": int(stream.get("width", 0)),
        "height": int(stream.get("height", 0)),
    }


# --- extraction ---------------------------------------------------------------

def extract_frames(video: str, frames_dir: str, scene: float, interval: float,
                   fps: float, width: int) -> list[tuple[str, float | None]]:
    """One chronological ffmpeg pass: keep a frame on every scene change OR at
    least one per `interval` seconds (density floor). `showinfo` reports each
    kept frame's pts_time so frames map back to source seconds. Scales the
    LONG side to `width` so portrait (9:16) sources stay small. Returns
    [(raw_path, timestamp_or_None), ...] in time order."""
    os.makedirs(frames_dir, exist_ok=True)
    every_n = max(1, round(fps * interval))
    scale = f"scale='if(gt(iw,ih),{width},-2)':'if(gt(iw,ih),-2,{width})'"
    vf = f"select='gt(scene,{scene})+not(mod(n,{every_n}))',showinfo,{scale}"
    r = _run(["ffmpeg", "-y", "-i", video, "-vf", vf, "-vsync", "vfr",
              os.path.join(frames_dir, "raw_%05d.jpg"),
              "-hide_banner", "-loglevel", "info"])  # info: showinfo logs there
    files = sorted(glob.glob(os.path.join(frames_dir, "raw_*.jpg")))
    if r.returncode != 0 and not files:
        die(f"ffmpeg frame extraction failed: {r.stderr.strip().splitlines()[-1] if r.stderr.strip() else 'unknown error'}")
    times = [float(m) for m in re.findall(r"pts_time:\s*([0-9]+(?:\.[0-9]+)?)", r.stderr)]
    if len(times) != len(files):
        progress(f"warning: showinfo reported {len(times)} timestamps for "
                 f"{len(files)} frames — falling back to index-based names")
        return [(f, None) for f in files]
    return list(zip(files, times))


# --- dedup --------------------------------------------------------------------

def dedup_frames(frames: list[tuple[str, float | None]], threshold: float,
                 window: int, max_frames: int) -> list[tuple[str, float | None]]:
    """Drop near-duplicates by real pixel difference (16x16 RGB downscale; a
    frame counts as new when >threshold % of pixels differ by >25 on any
    channel) against a sliding window of the last `window` kept frames — the
    window also catches A-B-A alternation. Then thin uniformly to `max_frames`
    so survivors stay spread across the timeline."""
    from PIL import Image

    def sig(path: str, size: int = 16):
        return list(Image.open(path).convert("RGB").resize((size, size)).getdata())

    def pct_diff(a, b, tol: int = 25) -> float:
        changed = sum(max(abs(x[0] - y[0]), abs(x[1] - y[1]), abs(x[2] - y[2])) > tol
                      for x, y in zip(a, b))
        return 100.0 * changed / len(a)

    kept: list[tuple[str, float | None]] = []
    recent: list[list] = []
    for path, ts in frames:
        h = sig(path)
        dist = min((pct_diff(h, k) for k in recent), default=None)
        if dist is None or dist > threshold:
            kept.append((path, ts))
            recent.append(h)
            if len(recent) > window:
                recent.pop(0)
        else:
            os.remove(path)

    if len(kept) > max_frames:
        step = len(kept) / max_frames
        keep_idx = {int(i * step) for i in range(max_frames)}
        thinned = []
        for i, (path, ts) in enumerate(kept):
            if i in keep_idx:
                thinned.append((path, ts))
            else:
                os.remove(path)
        kept = thinned
    return kept


def rename_frames(frames_dir: str, kept: list[tuple[str, float | None]]) -> list[tuple[str, float]]:
    """Name each kept frame by its source second: frames/t0012.4.jpg. Falls
    back to frame index when no timestamp is available. Two-step rename via
    tmp_ avoids collisions with existing names."""
    final: list[tuple[str, float]] = []
    used: set[str] = set()
    for i, (path, ts) in enumerate(kept):
        if ts is None:
            name = f"frame_{i + 1:03d}.jpg"
            ts = -1.0
        else:
            name = f"t{ts:06.1f}.jpg"
            if name in used:  # two keyframes inside the same 0.1s
                name = f"t{ts:07.2f}.jpg"
        used.add(name)
        os.rename(path, os.path.join(frames_dir, "tmp_" + name))
        final.append((name, ts))
    for name, _ in final:
        os.rename(os.path.join(frames_dir, "tmp_" + name),
                  os.path.join(frames_dir, name))
    return final


# --- grids --------------------------------------------------------------------

def make_grids(frames_dir: str, out_dir: str, frames: list[tuple[str, float]],
               cols: int, rows: int, cell: int) -> list[str]:
    """Tile the kept frames chronologically into contact sheets — consecutive
    frames side by side let the reader follow motion far better than isolated
    stills. Each cell fits inside a `cell`x`cell` box (either orientation) with
    a MM:SS.s label bar."""
    from PIL import Image, ImageDraw, ImageFont

    if not frames:
        return []
    first = Image.open(os.path.join(frames_dir, frames[0][0]))
    if first.width >= first.height:
        cw, fh = cell, max(1, round(cell * first.height / first.width))
    else:
        cw, fh = max(1, round(cell * first.width / first.height)), cell
    label_h = 22
    ch = fh + label_h
    try:
        font = ImageFont.load_default(size=15)
    except TypeError:  # Pillow < 10.1
        font = ImageFont.load_default()

    per = cols * rows
    sheets: list[str] = []
    for gi in range(0, len(frames), per):
        batch = frames[gi:gi + per]
        used_rows = (len(batch) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * cw, used_rows * ch), "black")
        draw = ImageDraw.Draw(sheet)
        for i, (name, ts) in enumerate(batch):
            im = Image.open(os.path.join(frames_dir, name)).resize((cw, fh))
            x, y = (i % cols) * cw, (i // cols) * ch
            sheet.paste(im, (x, y + label_h))
            label = mmss(ts) if ts >= 0 else name
            draw.text((x + 6, y + 3), label, fill="white", font=font)
        dest = os.path.join(out_dir, f"grid_{gi // per + 1:02d}.jpg")
        sheet.save(dest, quality=85)
        sheets.append(dest)
    return sheets


# --- transcript ---------------------------------------------------------------

def load_timed_text(path: str) -> list[tuple[float, float, str]]:
    """Read a Cuerex Transcript JSON ({segments:[{start,end,text}]}) or a bare
    list of {start,end,text} objects. Returns [(start, end, text), ...]."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError) as e:
        die(f"cannot read transcript {path}: {e}")
    segments = data.get("segments") if isinstance(data, dict) else data
    if not isinstance(segments, list):
        die(f"unrecognized transcript shape in {path} (expected segments list)")
    out = []
    for seg in segments:
        try:
            out.append((float(seg["start"]), float(seg["end"]), str(seg["text"]).strip()))
        except (KeyError, TypeError, ValueError):
            continue
    return out


# --- manifest -----------------------------------------------------------------

def write_manifest(out_dir: str, args, info: dict, extracted: int,
                   frames: list[tuple[str, float]], grids: list[str],
                   timed_text: list[tuple[float, float, str]], per: int) -> str:
    lines: list[str] = []
    if args.why:
        lines += [f"viewing intent: {args.why}",
                  "(reader: analyse the frames and timed text with this intent "
                  "as the lens — surface what serves it first, skip what doesn't)",
                  ""]
    lines += [
        f"source: {args.input}",
        f"duration: {info['duration']:.1f}s | resolution: {info['width']}x{info['height']} | fps: {info['fps']:.2f}",
        f"frames: {len(frames)} kept (scene-change + density floor, deduped from {extracted} extracted)",
        f"frames dir: {os.path.join(out_dir, 'frames')} (filenames are source seconds: t0012.4.jpg = 12.4s)",
        f"grids: {len(grids)} contact sheets (chronological; cell labels are MM:SS.s source time)",
        "",
        "--- frame index ---",
    ]
    for i, (name, ts) in enumerate(frames):
        stamp = mmss(ts) if ts >= 0 else "??:??"
        lines.append(f"{name}  {stamp}  (grid_{i // per + 1:02d})")
    lines.append("")
    if timed_text:
        lines.append(f"--- timed text (from {args.transcript}) ---")
        for start, end, text in timed_text:
            lines.append(f"[{mmss(start)}-{mmss(end)}] {text}")
    else:
        lines.append("--- timed text ---")
        lines.append("(none — pass --transcript transcript_fixed.json to align speech with frames)")
    path = os.path.join(out_dir, "MANIFEST.txt")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return path


# --- main ---------------------------------------------------------------------

def main() -> None:
    ap = argparse.ArgumentParser(
        description="Extract scene-aware keyframes + contact-sheet grids + MANIFEST from a video.")
    ap.add_argument("--input", required=True, help="video file to watch")
    ap.add_argument("--out", required=True, help="watch-pack output directory")
    ap.add_argument("--why", default="", help="viewing lens, written at the top of MANIFEST.txt")
    ap.add_argument("--transcript", default=None,
                    help="Cuerex Transcript JSON to inline as timed text (transcript_fixed.json / work/transcripts/<id>.json)")
    ap.add_argument("--scene", type=float, default=0.30, help="scene-change threshold 0-1 (default 0.30)")
    ap.add_argument("--interval", type=float, default=1.0,
                    help="density floor: guarantee >=1 frame every N seconds (default 1.0)")
    ap.add_argument("--max-frames", type=int, default=60, help="cap kept frames after dedup (default 60)")
    ap.add_argument("--dedup", type=float, default=8.0,
                    help="min %% pixel difference vs recent kept frames to keep a frame (default 8)")
    ap.add_argument("--width", type=int, default=640, help="scale the frame's long side to this (default 640)")
    ap.add_argument("--grid", default="3x3", help="contact-sheet layout COLSxROWS (default 3x3)")
    ap.add_argument("--cell", type=int, default=480, help="grid cell bounding box in px (default 480)")
    args = ap.parse_args()

    for tool in ("ffmpeg", "ffprobe"):
        if shutil.which(tool) is None:
            die(f"{tool} not found on PATH. Install it (macOS: brew install ffmpeg).")
    try:
        import PIL  # noqa: F401
    except ImportError:
        die("Pillow is not installed. Run: pip install -r scripts/requirements.txt")
    if not os.path.exists(args.input):
        die(f"input video not found: {args.input}")
    m = re.fullmatch(r"(\d+)x(\d+)", args.grid)
    if not m:
        die(f"--grid must look like 3x3, got: {args.grid}")
    cols, rows = int(m.group(1)), int(m.group(2))

    os.makedirs(args.out, exist_ok=True)
    frames_dir = os.path.join(args.out, "frames")

    info = probe(args.input)
    progress(f"{args.input}: {info['duration']:.1f}s {info['width']}x{info['height']} @ {info['fps']:.2f}fps")

    progress(f"extracting frames (scene>{args.scene} or every {args.interval}s)...")
    raw = extract_frames(args.input, frames_dir, args.scene, args.interval,
                         info["fps"], args.width)
    progress(f"extracted {len(raw)} frames; deduplicating (>{args.dedup}% pixel change)...")
    kept = dedup_frames(raw, args.dedup, window=4, max_frames=args.max_frames)
    frames = rename_frames(frames_dir, kept)
    progress(f"kept {len(frames)} frames; building {cols}x{rows} grids...")
    grids = make_grids(frames_dir, args.out, frames, cols, rows, args.cell)

    timed_text = load_timed_text(args.transcript) if args.transcript else []
    manifest = write_manifest(args.out, args, info, len(raw), frames, grids,
                              timed_text, per=cols * rows)
    progress(f"watch pack ready: {manifest}")

    print(json.dumps({
        "manifest": manifest,
        "grids": grids,
        "framesDir": frames_dir,
        "frameCount": len(frames),
        "duration": round(info["duration"], 1),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
