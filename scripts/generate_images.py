#!/usr/bin/env python3
"""Generate images with Gemini (google-genai) for Cuerex insert visuals.

Aspect ratio is driven by --format (16:9, 9:16, 1:1) and passed to the API
config. Single-image and batch modes are supported.

Usage:
    python generate_images.py --prompt "a cat astronaut" \\
        --out public/images/foo.png --format 16:9

    python generate_images.py --batch jobs.json --format 9:16
        # jobs.json: [{"prompt":"...","out":"public/images/x.png"}, ...]
        # per-job "format" overrides the CLI --format when present.

API key is read from GEMINI_API_KEY or GOOGLE_API_KEY.
"""

from __future__ import annotations

import argparse
import json
import os
import sys

VALID_FORMATS = {"16:9", "9:16", "1:1"}
DEFAULT_MODEL = "gemini-2.5-flash-image"


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def die(msg: str, code: int = 1) -> "None":
    log(f"error: {msg}")
    sys.exit(code)


def get_client():
    try:
        from google import genai
    except ImportError:
        die(
            "google-genai is not installed. Run:\n"
            "    pip install -r requirements.txt\n"
            "or: pip install google-genai"
        )

    api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        die("set GEMINI_API_KEY or GOOGLE_API_KEY in the environment.")

    from google import genai  # re-import for type at call site

    return genai.Client(api_key=api_key)


def generate_one(client, model: str, prompt: str, out_path: str, aspect: str) -> None:
    from google.genai import types

    if aspect not in VALID_FORMATS:
        die(f"invalid format '{aspect}'; choose one of {sorted(VALID_FORMATS)}")

    log(f"[gemini] generating ({aspect}): {prompt[:70]} -> {out_path}")
    try:
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_modalities=["IMAGE"],
                image_config=types.ImageConfig(aspect_ratio=aspect),
            ),
        )
    except Exception as exc:  # noqa: BLE001
        die(f"Gemini request failed: {exc}")

    image_bytes = _extract_image_bytes(response)
    if image_bytes is None:
        die("no image returned by Gemini (check prompt / model / quota).")

    out_dir = os.path.dirname(os.path.abspath(out_path))
    os.makedirs(out_dir, exist_ok=True)
    with open(out_path, "wb") as f:
        f.write(image_bytes)
    log(f"[gemini] saved {len(image_bytes)} bytes to {out_path}")


def _extract_image_bytes(response) -> bytes | None:
    """Pull raw image bytes out of a generate_content response."""
    candidates = getattr(response, "candidates", None) or []
    for cand in candidates:
        content = getattr(cand, "content", None)
        parts = getattr(content, "parts", None) or []
        for part in parts:
            inline = getattr(part, "inline_data", None)
            if inline is not None and getattr(inline, "data", None):
                return inline.data
    return None


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Generate images with Gemini for Cuerex.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument("--prompt", help="Text prompt (single-image mode).")
    p.add_argument("--out", help="Output PNG path (single-image mode).")
    p.add_argument("--batch", help="JSON file: [{prompt, out, [format]}, ...].")
    p.add_argument(
        "--format",
        default="16:9",
        choices=sorted(VALID_FORMATS),
        help="Aspect ratio (default 16:9).",
    )
    p.add_argument("--model", default=DEFAULT_MODEL, help="Gemini image model id.")
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)

    if not args.batch and not (args.prompt and args.out):
        die("provide --prompt and --out, or --batch jobs.json.")

    client = get_client()

    if args.batch:
        if not os.path.isfile(args.batch):
            die(f"batch file not found: {args.batch}")
        with open(args.batch, "r", encoding="utf-8") as f:
            jobs = json.load(f)
        if not isinstance(jobs, list):
            die(f"{args.batch} must be a JSON array of jobs.")
        log(f"[batch] {len(jobs)} job(s)")
        for i, job in enumerate(jobs):
            if not isinstance(job, dict) or "prompt" not in job or "out" not in job:
                die(f"job {i} must have 'prompt' and 'out'.")
            aspect = job.get("format", args.format)
            generate_one(client, args.model, job["prompt"], job["out"], aspect)
        log(f"[done] generated {len(jobs)} image(s)")
    else:
        generate_one(client, args.model, args.prompt, args.out, args.format)
        log("[done] generated 1 image")

    return 0


if __name__ == "__main__":
    sys.exit(main())
