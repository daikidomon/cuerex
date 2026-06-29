#!/usr/bin/env python3
"""Chroma-key a green-screen video over a background video into one clip MP4.

This is the ffmpeg-based clip generator for /cuerex-clip-gen: instead of
authoring HTML and rendering with HyperFrames, it takes an existing
green-screen foreground and composites it over a background video, producing a
single MP4 asset for `public/clips/` that Remotion overlays via
`insertClipData.ts`. The source videos are never mutated.

The foreground drives the output: the result has the foreground's dimensions
and duration. The background is scaled to cover (center-crop) and looped if it
is shorter than the foreground.

Usage:
    python chromakey.py --fg green.mov --bg background.mp4 \\
        --out public/clips/keyed.mp4

    # tune the key if green fringes remain or holes appear:
    python chromakey.py --fg green.mov --bg bg.mp4 --out keyed.mp4 \\
        --color green --similarity 0.18 --blend 0.08 --bg-start 12.0

Requires ffmpeg and ffprobe on PATH.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys

# Friendly aliases -> ffmpeg color spec accepted by the chromakey filter.
COLOR_ALIASES = {
    "green": "0x00FF00",
    "blue": "0x0000FF",
}


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def die(msg: str, code: int = 1) -> "None":
    log(f"error: {msg}")
    sys.exit(code)


def require_tool(name: str) -> str:
    path = shutil.which(name)
    if not path:
        die(
            f"{name} not found on PATH. Install ffmpeg:\n"
            "    macOS:        brew install ffmpeg\n"
            "    Debian/Ubuntu: sudo apt-get install ffmpeg"
        )
    return path


def probe_video(path: str) -> dict:
    """Return the first video stream's *display* {width, height, duration}.

    Width/height are corrected for rotation metadata: a portrait phone clip
    stored as 1920x1080 with a -90 rotation reports 1080x1920 here, matching
    what ffmpeg's default autorotation produces when decoding for filters.
    """
    if not os.path.isfile(path):
        die(f"file not found: {path}")
    try:
        out = subprocess.run(
            [
                "ffprobe", "-v", "error",
                "-select_streams", "v:0",
                "-show_entries",
                "stream=width,height:stream_side_data=rotation:format=duration",
                "-of", "json", path,
            ],
            capture_output=True, text=True, check=True,
        ).stdout
    except subprocess.CalledProcessError as exc:
        die(f"ffprobe failed on {path}: {exc.stderr.strip() or exc}")
    data = json.loads(out)
    streams = data.get("streams") or []
    if not streams:
        die(f"no video stream in {path}")
    s = streams[0]
    w, h = int(s["width"]), int(s["height"])

    rotation = 0
    for sd in s.get("side_data_list") or []:
        if "rotation" in sd:
            rotation = int(sd["rotation"])
            break
    if abs(rotation) % 180 == 90:
        w, h = h, w  # display is rotated 90/270deg -> swap to upright dims

    dur = data.get("format", {}).get("duration")
    return {"width": w, "height": h, "duration": float(dur) if dur else None}


def sample_key_color(path: str) -> str:
    """Average the top-left patch of the (autorotated) frame as 0xRRGGBB.

    Green-screen backdrops fill the frame edges, so the top-left corner is a
    reliable sample of the actual key color even when it is a non-pure cloth
    green like 0x8dd348 rather than 0x00FF00.
    """
    try:
        raw = subprocess.run(
            [
                "ffmpeg", "-v", "error", "-i", path,
                "-vf", "crop=iw/6:ih/6:0:0,scale=1:1,format=rgb24",
                "-frames:v", "1", "-f", "rawvideo", "-",
            ],
            capture_output=True, check=True,
        ).stdout
    except subprocess.CalledProcessError as exc:
        die(f"could not sample key color from {path}: {exc.stderr.decode(errors='ignore').strip() or exc}")
    if len(raw) < 3:
        die(f"could not sample key color from {path} (no pixel data)")
    r, g, b = raw[0], raw[1], raw[2]
    return f"0x{r:02X}{g:02X}{b:02X}"


def spill_channel(color: str) -> str:
    """Pick the dominant backdrop channel ('g'/'b') from a 0xRRGGBB key color."""
    try:
        v = int(color, 16)
    except ValueError:
        return "g"
    r, g, b = (v >> 16) & 0xFF, (v >> 8) & 0xFF, v & 0xFF
    return "b" if (b >= g and b >= r) else "g"


def despill_expr(color: str, strength: float) -> str:
    """A geq filter that suppresses backdrop spill without tinting the subject.

    Classic limiter: clamp the backdrop channel to the max of the other two, so
    a pixel only changes where that channel is *excess* (true spill on hair
    edges / fringe). Skin (red-dominant) and a blue shirt (blue-dominant) are
    left alone, so this does not redden the face the way despill=type=green does.
    `strength` (0..1) blends between the original and the fully-limited value.
    Single quotes protect the commas inside min()/max() from the graph parser.
    """
    k = strength
    ch = spill_channel(color)  # 'g' for green screens, 'b' for blue
    others = "max(r(X,Y),b(X,Y))" if ch == "g" else "max(r(X,Y),g(X,Y))"
    limited = f"(1-{k})*{ch}(X,Y)+{k}*min({ch}(X,Y),{others})"
    exprs = {
        "r": "r(X,Y)", "g": "g(X,Y)", "b": "b(X,Y)", "a": "alpha(X,Y)",
    }
    exprs[ch] = limited
    parts = ":".join(f"{c}='{exprs[c]}'" for c in ("r", "g", "b", "a"))
    return f"geq={parts}"


def build_filter(
    width: int, height: int, color: str, sim: float, blend: float,
    despill: float, solidify: bool, floor: int, gain: float,
) -> str:
    """Assemble the filtergraph.

    The foreground chain is: key out the backdrop, optionally suppress spill
    (limit the backdrop channel — see despill_expr), then optionally "solidify"
    the matte so a spill-tinted subject interior (a face going semi-transparent)
    is pushed back to fully opaque while only true-backdrop pixels stay keyed.
    """
    fg = [f"chromakey={color}:{sim}:{blend}"]
    use_rgba = despill > 0
    if use_rgba:
        fg.append("format=rgba")
        fg.append(despill_expr(color, despill))
    if solidify:
        # Map alpha so <=floor -> 0 (kills residual spill) and the subject's
        # partial-alpha interior climbs steeply to 255.
        if not use_rgba:
            fg.append("format=yuva420p")
        fg.append(f"lut=a='clip((val-{floor})*{gain},0,255)'")
    if use_rgba:
        fg.append("format=yuva420p")  # back to planar alpha for overlay
    fg_chain = ",".join(fg)
    return (
        f"[1:v]scale={width}:{height}:force_original_aspect_ratio=increase,"
        f"crop={width}:{height},setsar=1[bg];"
        f"[0:v]{fg_chain}[ck];"
        f"[bg][ck]overlay=shortest=1,format=yuv420p[v]"
    )


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    require_tool("ffmpeg")
    require_tool("ffprobe")

    fg = probe_video(args.fg)
    probe_video(args.bg)  # validate bg is a real video; sizing is automatic

    if args.color.lower() == "auto":
        color = sample_key_color(args.fg)
        log(f"[chromakey] auto-sampled key color = {color}")
    else:
        color = COLOR_ALIASES.get(args.color.lower(), args.color)
    if not (0.0 <= args.similarity <= 1.0):
        die("--similarity must be between 0.0 and 1.0")
    if not (0.0 <= args.blend <= 1.0):
        die("--blend must be between 0.0 and 1.0")
    if not (0.0 <= args.despill <= 1.0):
        die("--despill must be between 0.0 and 1.0")

    filtergraph = build_filter(
        fg["width"], fg["height"], color, args.similarity, args.blend,
        args.despill, not args.no_solidify, args.solidify_floor, args.solidify_gain,
    )

    cmd = ["ffmpeg", "-y"]
    cmd += ["-i", args.fg]
    # Loop the background so it always covers the foreground's full duration,
    # optionally starting at --bg-start seconds in.
    cmd += ["-stream_loop", "-1"]
    if args.bg_start > 0:
        cmd += ["-ss", str(args.bg_start)]
    cmd += ["-i", args.bg]
    cmd += ["-filter_complex", filtergraph, "-map", "[v]"]

    if args.audio == "fg":
        cmd += ["-map", "0:a:0?"]
    elif args.audio == "bg":
        cmd += ["-map", "1:a:0?"]
    # "none" -> map no audio. Only the first audio stream is taken so that
    # extra/broken streams (e.g. a phone's empty data-as-audio track) are ignored.

    cmd += [
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium",
        "-c:a", "aac", "-b:a", "192k",
        "-shortest", "-movflags", "+faststart",
    ]

    out_dir = os.path.dirname(os.path.abspath(args.out))
    os.makedirs(out_dir, exist_ok=True)
    cmd += [args.out]

    log(
        f"[chromakey] fg={args.fg} ({fg['width']}x{fg['height']}, "
        f"{fg['duration']:.2f}s) over bg={args.bg}"
    )
    log(
        f"[chromakey] key color={color} similarity={args.similarity} blend={args.blend} "
        f"despill={args.despill} solidify={'off' if args.no_solidify else 'on'}"
    )
    try:
        subprocess.run(cmd, check=True)
    except subprocess.CalledProcessError as exc:
        die(f"ffmpeg failed (exit {exc.returncode}). Re-run with the printed command to debug.")

    log(f"[done] wrote {args.out}")
    return 0


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Chroma-key a green-screen video over a background into one clip MP4.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument("--fg", required=True, help="Foreground green-screen video.")
    p.add_argument("--bg", required=True, help="Background video to show behind the key.")
    p.add_argument("--out", required=True, help="Output MP4 path (e.g. public/clips/keyed.mp4).")
    p.add_argument(
        "--color", default="auto",
        help="Key color: 'auto' (sample the backdrop), 'green', 'blue', or a 0xRRGGBB value.",
    )
    p.add_argument(
        "--similarity", type=float, default=0.09,
        help="Chroma similarity (0..1). Raise to remove more green; lower if the subject erodes.",
    )
    p.add_argument(
        "--blend", type=float, default=0.04,
        help="Edge blend (0..1). Raise to soften the matte edge.",
    )
    p.add_argument(
        "--despill", type=float, default=1.0,
        help="Spill suppression (0..1): clamp the backdrop channel to neutralize "
             "green/blue fringe. Only affects pixels where that channel is excess, "
             "so it does not redden skin. 0 disables.",
    )
    p.add_argument(
        "--no-solidify", action="store_true",
        help="Disable matte solidification (the step that keeps a spill-tinted "
             "face from going semi-transparent over a bright background).",
    )
    p.add_argument(
        "--solidify-floor", type=int, default=45,
        help="Alpha at/below this (0..255) becomes fully transparent when solidifying.",
    )
    p.add_argument(
        "--solidify-gain", type=float, default=7.0,
        help="Slope pushing the subject's interior alpha up to opaque when solidifying.",
    )
    p.add_argument(
        "--bg-start", type=float, default=0.0,
        help="Start offset (seconds) into the background video.",
    )
    p.add_argument(
        "--audio", default="fg", choices=["fg", "bg", "none"],
        help="Which audio track to keep.",
    )
    return p.parse_args(argv)


if __name__ == "__main__":
    sys.exit(main())
