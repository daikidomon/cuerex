#!/usr/bin/env python3
"""Apply a typo dictionary to a transcript, and grow the dictionary over time.

Two modes:

1. FIX (default): load transcript.json + typo_dict.json, replace every
   wrong->right pair across segment text and per-word text, write
   transcript_fixed.json, and APPEND each applied replacement to
   transcript_corrections.json. Existing log entries are preserved.

       python fix_transcript.py --in transcript.json --dict typo_dict.json \\
           --out transcript_fixed.json --log transcript_corrections.json

2. LEARN: merge a list of {from,to} pairs (e.g. LLM-found fixes Claude wrote)
   into typo_dict.json so the dictionary grows for future runs.

       python fix_transcript.py --dict typo_dict.json \\
           --learn corrections_to_add.json

Schemas (see ARCHITECTURE.md):
    transcript.json / transcript_fixed.json:
        { language, duration, segments:[{id,start,end,text,words?:[{word,start,end}]}] }
    typo_dict.json:
        { "<wrong>": "<right>", ... }
    transcript_corrections.json:
        [ {from,to,reason,source:"dict"|"llm",at:ISO8601}, ... ]

Pure standard library — no external dependencies.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def die(msg: str, code: int = 1) -> "None":
    log(f"error: {msg}")
    sys.exit(code)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_json(path: str):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        die(f"file not found: {path}")
    except json.JSONDecodeError as exc:
        die(f"invalid JSON in {path}: {exc}")


def write_json(path: str, data) -> None:
    out_dir = os.path.dirname(os.path.abspath(path))
    os.makedirs(out_dir, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


# --------------------------------------------------------------------------- #
# FIX mode
# --------------------------------------------------------------------------- #
def apply_dict(text: str, typo_dict: dict[str, str]) -> tuple[str, list[tuple[str, str]]]:
    """Replace every wrong->right occurrence in text.

    Returns (new_text, applied) where applied is a list of (from, to) tuples,
    one per occurrence replaced (so the correction log reflects real edits).
    Longer keys are applied first to avoid partial-overlap surprises.
    """
    applied: list[tuple[str, str]] = []
    new_text = text
    for wrong in sorted(typo_dict, key=len, reverse=True):
        if not wrong:
            continue
        right = typo_dict[wrong]
        count = new_text.count(wrong)
        if count:
            new_text = new_text.replace(wrong, right)
            applied.extend([(wrong, right)] * count)
    return new_text, applied


def fix_mode(args: argparse.Namespace) -> int:
    transcript = load_json(args.in_path)
    typo_dict = load_json(args.dict_path)
    if not isinstance(typo_dict, dict):
        die(f"{args.dict_path} must be a JSON object of wrong->right strings.")

    corrections: list[dict] = []
    total = 0

    for seg in transcript.get("segments", []):
        if isinstance(seg.get("text"), str):
            new_text, applied = apply_dict(seg["text"], typo_dict)
            seg["text"] = new_text
            for frm, to in applied:
                corrections.append(
                    {"from": frm, "to": to, "reason": "dictionary", "source": "dict", "at": now_iso()}
                )
            total += len(applied)
        for w in seg.get("words", []) or []:
            if isinstance(w.get("word"), str):
                new_word, applied = apply_dict(w["word"], typo_dict)
                w["word"] = new_word
                # Per-word edits are part of the same correction; count them too.
                for frm, to in applied:
                    corrections.append(
                        {"from": frm, "to": to, "reason": "dictionary", "source": "dict", "at": now_iso()}
                    )
                total += len(applied)

    write_json(args.out_path, transcript)

    # Append to (or create) the corrections log, preserving existing entries.
    if args.log_path:
        existing: list = []
        if os.path.isfile(args.log_path):
            loaded = load_json(args.log_path)
            if isinstance(loaded, list):
                existing = loaded
            else:
                log(f"warning: {args.log_path} was not a JSON array; starting fresh.")
        existing.extend(corrections)
        write_json(args.log_path, existing)
        log(f"[fix] logged {len(corrections)} corrections to {args.log_path} "
            f"(total now {len(existing)})")

    log(f"[done] wrote {args.out_path} ({total} replacements applied)")
    return 0


# --------------------------------------------------------------------------- #
# LEARN mode
# --------------------------------------------------------------------------- #
def learn_mode(args: argparse.Namespace) -> int:
    additions = load_json(args.learn_path)
    if not isinstance(additions, list):
        die(f"{args.learn_path} must be a JSON array of {{from,to}} objects.")

    typo_dict: dict[str, str] = {}
    if os.path.isfile(args.dict_path):
        loaded = load_json(args.dict_path)
        if isinstance(loaded, dict):
            typo_dict = loaded
        else:
            die(f"{args.dict_path} must be a JSON object.")

    added = 0
    updated = 0
    for item in additions:
        if not isinstance(item, dict) or "from" not in item or "to" not in item:
            log(f"warning: skipping malformed entry: {item!r}")
            continue
        frm = str(item["from"])
        to = str(item["to"])
        if not frm:
            continue
        if frm in typo_dict:
            if typo_dict[frm] != to:
                typo_dict[frm] = to
                updated += 1
        else:
            typo_dict[frm] = to
            added += 1

    write_json(args.dict_path, typo_dict)
    log(f"[learn] {added} added, {updated} updated; dictionary now has {len(typo_dict)} entries.")
    return 0


# --------------------------------------------------------------------------- #
# CLI
# --------------------------------------------------------------------------- #
def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Apply/grow a typo dictionary over a Cuerex transcript.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument("--in", dest="in_path", help="Input transcript.json (fix mode).")
    p.add_argument("--dict", dest="dict_path", required=True, help="typo_dict.json (wrong->right).")
    p.add_argument("--out", dest="out_path", help="Output transcript_fixed.json (fix mode).")
    p.add_argument("--log", dest="log_path", help="transcript_corrections.json append log (fix mode).")
    p.add_argument(
        "--learn",
        dest="learn_path",
        help="JSON array of {from,to} to merge into the dictionary (learn mode).",
    )
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)

    if args.learn_path:
        return learn_mode(args)

    missing = [name for name, val in (("--in", args.in_path), ("--out", args.out_path)) if not val]
    if missing:
        die(f"fix mode requires {', '.join(missing)} (or pass --learn for learn mode).")
    return fix_mode(args)


if __name__ == "__main__":
    sys.exit(main())
