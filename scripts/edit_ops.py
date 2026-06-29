#!/usr/bin/env python3
"""Dry-run and apply Cuerex edit ops.

Phase 3 intentionally supports:

  - dry-run
  - apply
  - update_telop
  - add_se dry-run only
  - src/data/telopData.json as the source of truth

It performs validation and prints a semantic diff before writing. `apply`
intentionally remains limited to update_telop until non-telop data files are
safe to rewrite.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
import json
import os
import sys
import tempfile
from typing import Any

TELOP_TEMPLATES = {
    "whiteBlue",
    "whiteBlueV2",
    "red",
    "orangeGradient",
    "blackOnWhite",
    "cruelNavy",
    "purpleGradient",
}

TELOP_ANIMATIONS = {
    "none",
    "slideIn",
    "fadeOnly",
    "slideFromLeft",
    "fadeBlurFromBottom",
    "slideLeftFadeBlur",
    "fadeFromRight",
    "fadeFromLeft",
    "charByChar",
}

TELOP_PATCH_KEYS = {"start", "end", "text", "template", "animation"}
SE_EXTENSIONS = {".mp3", ".wav", ".m4a", ".aac", ".ogg"}


@dataclass
class PlannedOp:
    op: dict[str, Any]
    type: str
    target_index: int | None = None
    before: dict[str, Any] | None = None
    after: dict[str, Any] | None = None


class EditOpsError(Exception):
    pass


def log(message: str) -> None:
    print(message, file=sys.stderr, flush=True)


def load_json(path: str) -> Any:
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError as exc:
        raise EditOpsError(f"file not found: {path}") from exc
    except json.JSONDecodeError as exc:
        raise EditOpsError(f"invalid JSON: {path}: {exc}") from exc


def write_json(path: str, data: Any) -> None:
    directory = os.path.dirname(path)
    os.makedirs(directory, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(prefix=".edit-ops-", suffix=".json", dir=directory)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
        os.replace(tmp_path, path)
    except Exception:
        try:
            os.unlink(tmp_path)
        except FileNotFoundError:
            pass
        raise


def format_time(seconds: float) -> str:
    total = max(0, int(seconds))
    ms = int(round((seconds - int(seconds)) * 1000))
    if ms == 1000:
        total += 1
        ms = 0
    h = total // 3600
    m = (total % 3600) // 60
    s = total % 60
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"


def one_line(text: str, limit: int = 46) -> str:
    compact = " ".join(str(text).split())
    if len(compact) <= limit:
        return compact
    return compact[: limit - 1] + "..."


def as_ops(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        ops = payload
    elif isinstance(payload, dict) and isinstance(payload.get("ops"), list):
        ops = payload["ops"]
    else:
        raise EditOpsError("edit ops must be a JSON array or an object with an ops array")
    if not all(isinstance(op, dict) for op in ops):
        raise EditOpsError("every edit op must be an object")
    return ops


def telop_path(project: str) -> str:
    return os.path.join(project, "src", "data", "telopData.json")


def se_path(project: str) -> str:
    return os.path.join(project, "src", "data", "seData.ts")


def asset_path(project: str, src: str) -> str:
    if src.startswith("public/"):
        rel = src[len("public/") :]
    else:
        rel = src
    return os.path.join(project, "public", os.path.normpath(rel))


def safe_public_relative(src: str) -> bool:
    rel = src[len("public/") :] if src.startswith("public/") else src
    normalized = os.path.normpath(rel)
    return normalized not in {"", ".", ".."} and not normalized.startswith(f"..{os.sep}")


def load_telops(project: str) -> list[dict[str, Any]]:
    telops = load_json(telop_path(project))
    if not isinstance(telops, list):
        raise EditOpsError("src/data/telopData.json must contain an array")
    for i, telop in enumerate(telops):
        if not isinstance(telop, dict):
            raise EditOpsError(f"telopData[{i}] must be an object")
        for key in ("id", "start", "end", "text", "template", "animation"):
            if key not in telop:
                raise EditOpsError(f"telopData[{i}] is missing {key}")
    return telops


def index_telops(telops: list[dict[str, Any]]) -> tuple[dict[str, tuple[int, dict[str, Any]]], list[str]]:
    by_id: dict[str, tuple[int, dict[str, Any]]] = {}
    errors: list[str] = []
    for i, telop in enumerate(telops):
        telop_id = str(telop["id"])
        if telop_id in by_id:
            errors.append(f"duplicate telop id: {telop_id}")
            continue
        by_id[telop_id] = (i, telop)
    return by_id, errors


def validate_telop(candidate: dict[str, Any], context: str) -> list[str]:
    errors: list[str] = []
    if not isinstance(candidate.get("id"), str) or not candidate["id"]:
        errors.append(f"{context}: id must be a non-empty string")
    for key in ("start", "end"):
        value = candidate.get(key)
        if not isinstance(value, (int, float)) or value < 0:
            errors.append(f"{context}: {key} must be a non-negative number")
    start = candidate.get("start")
    end = candidate.get("end")
    if isinstance(start, (int, float)) and isinstance(end, (int, float)) and end <= start:
        errors.append(f"{context}: end must be greater than start")
    if not isinstance(candidate.get("text"), str):
        errors.append(f"{context}: text must be a string")
    if candidate.get("template") not in TELOP_TEMPLATES:
        errors.append(f"{context}: template is not allowed: {candidate.get('template')!r}")
    if candidate.get("animation") not in TELOP_ANIMATIONS:
        errors.append(f"{context}: animation is not allowed: {candidate.get('animation')!r}")
    return errors


def validate_patch(patch: Any, context: str) -> tuple[dict[str, Any], list[str]]:
    errors: list[str] = []
    if not isinstance(patch, dict):
        return {}, [f"{context}: patch must be an object"]
    unknown = sorted(set(patch) - TELOP_PATCH_KEYS)
    if unknown:
        errors.append(f"{context}: unsupported patch keys: {', '.join(unknown)}")
    clean = {key: value for key, value in patch.items() if key in TELOP_PATCH_KEYS}
    if not clean:
        errors.append(f"{context}: patch is empty")
    if "start" in clean and not isinstance(clean["start"], (int, float)):
        errors.append(f"{context}: patch.start must be a number")
    if "end" in clean and not isinstance(clean["end"], (int, float)):
        errors.append(f"{context}: patch.end must be a number")
    if "text" in clean and not isinstance(clean["text"], str):
        errors.append(f"{context}: patch.text must be a string")
    if "template" in clean and clean["template"] not in TELOP_TEMPLATES:
        errors.append(f"{context}: patch.template is not allowed: {clean['template']!r}")
    if "animation" in clean and clean["animation"] not in TELOP_ANIMATIONS:
        errors.append(f"{context}: patch.animation is not allowed: {clean['animation']!r}")
    return clean, errors


def diff_fields(before: dict[str, Any], after: dict[str, Any]) -> list[tuple[str, Any, Any]]:
    fields = ["start", "end", "text", "template", "animation"]
    return [(key, before.get(key), after.get(key)) for key in fields if before.get(key) != after.get(key)]


def print_update_telop(index: int, op: dict[str, Any], before: dict[str, Any], after: dict[str, Any]) -> None:
    target_id = before["id"]
    reason = op.get("reason")
    changes = diff_fields(before, after)

    print(f"{index:02d}. update_telop {target_id}")
    if reason:
        print(f"    reason: {reason}")
    print(
        "    before: "
        f"{format_time(float(before['start']))} - {format_time(float(before['end']))} "
        f'"{one_line(before["text"])}"'
    )
    print(
        "    after : "
        f"{format_time(float(after['start']))} - {format_time(float(after['end']))} "
        f'"{one_line(after["text"])}"'
    )
    if not changes:
        print("    no-op: patch does not change this telop")
        return
    for key, old, new in changes:
        if key in {"start", "end"}:
            old = format_time(float(old))
            new = format_time(float(new))
        print(f"    {key:<9} {old!r} -> {new!r}")


def validate_add_se(op: dict[str, Any], project: str, context: str) -> list[str]:
    errors: list[str] = []
    if not os.path.isfile(se_path(project)):
        errors.append(f"{context}: src/data/seData.ts not found")
    if not isinstance(op.get("id"), str) or not op["id"]:
        errors.append(f"{context}: id must be a non-empty string")
    at = op.get("at")
    if not isinstance(at, (int, float)) or at < 0:
        errors.append(f"{context}: at must be a non-negative number")
    src = op.get("src")
    if not isinstance(src, str) or not src:
        errors.append(f"{context}: src must be a non-empty string")
    elif os.path.isabs(src):
        errors.append(f"{context}: src must be relative to public/")
    elif not safe_public_relative(src):
        errors.append(f"{context}: src must stay inside public/")
    elif os.path.splitext(src)[1].lower() not in SE_EXTENSIONS:
        errors.append(f"{context}: src must be an audio file ({', '.join(sorted(SE_EXTENSIONS))})")
    elif not os.path.isfile(asset_path(project, src)):
        errors.append(f"{context}: asset not found: public/{src.removeprefix('public/')}")
    volume = op.get("volume", 1)
    if not isinstance(volume, (int, float)) or volume < 0 or volume > 1:
        errors.append(f"{context}: volume must be a number between 0 and 1")
    return errors


def print_add_se(index: int, op: dict[str, Any]) -> None:
    reason = op.get("reason")
    volume = op.get("volume", 1)
    print(f"{index:02d}. add_se {op['id']}")
    if reason:
        print(f"    reason: {reason}")
    print(f"    at      {format_time(float(op['at']))}")
    print(f"    src     {op['src']!r}")
    print(f"    volume  {volume!r}")
    print("    apply   not supported in Phase 3")


def plan(project: str, ops_path: str) -> tuple[
    list[dict[str, Any]],
    list[dict[str, Any]],
    list[PlannedOp],
    list[str],
]:
    ops = as_ops(load_json(ops_path))
    needs_telops = any(op.get("type") == "update_telop" for op in ops)
    telops = load_telops(project) if needs_telops else []
    by_id, errors = index_telops(telops) if needs_telops else ({}, [])

    planned: list[PlannedOp] = []

    for i, op in enumerate(ops, 1):
        op_id = op.get("id", f"op[{i}]")
        context = f"{op_id} ({op.get('type', 'missing type')})"
        op_type = op.get("type")
        if op_type == "add_se":
            add_se_errors = validate_add_se(op, project, context)
            errors.extend(add_se_errors)
            if not add_se_errors:
                planned.append(PlannedOp(op=op, type="add_se"))
            continue
        if op_type != "update_telop":
            errors.append(f"{context}: unsupported op type in Phase 3")
            continue
        target_id = op.get("targetId")
        if not isinstance(target_id, str) or not target_id:
            errors.append(f"{context}: targetId must be a non-empty string")
            continue
        found = by_id.get(target_id)
        if found is None:
            errors.append(f"{context}: targetId not found: {target_id}")
            continue
        target_index, before = found
        patch, patch_errors = validate_patch(op.get("patch"), context)
        errors.extend(patch_errors)
        if patch_errors:
            continue
        after = {**before, **patch}
        errors.extend(validate_telop(after, context))
        planned.append(
            PlannedOp(op=op, type="update_telop", target_index=target_index, before=before, after=after),
        )

    return ops, telops, planned, errors


def print_header(project: str, ops_count: int, mode: str) -> None:
    print(f"Cuerex edit ops {mode}")
    print(f"Project: {project}")
    print(f"Ops: {ops_count}")
    if mode == "dry-run":
        print("Mode: dry-run only; no files will be written")
    else:
        print("Mode: apply after validation")
    print()


def print_plan(planned: list[PlannedOp]) -> None:
    print("Semantic diff")
    for i, item in enumerate(planned, 1):
        if item.type == "update_telop":
            assert item.before is not None and item.after is not None
            print_update_telop(i, item.op, item.before, item.after)
        elif item.type == "add_se":
            print_add_se(i, item.op)
        print()


def print_validation_errors(errors: list[str]) -> None:
    print("Validation failed")
    for error in errors:
        print(f"  - {error}")
    print()
    print("No files were written.")


def dry_run(project: str, ops_path: str) -> int:
    ops, _telops, planned, errors = plan(project, ops_path)
    print_header(project, len(ops), "dry-run")

    if errors:
        print_validation_errors(errors)
        return 1

    if not planned:
        print("No supported changes.")
        print("No files were written.")
        return 0

    print_plan(planned)

    print("Files that would change:")
    changed_files = planned_files(planned, dry_run=True)
    for path in changed_files:
        print(f"  - {path}")
    print()
    print("No files were written.")
    return 0


def planned_files(planned: list[PlannedOp], dry_run: bool) -> list[str]:
    files: list[str] = []
    if any(item.type == "update_telop" for item in planned):
        files.append("src/data/telopData.json")
    if dry_run and any(item.type == "add_se" for item in planned):
        files.append("src/data/seData.ts")
    return files


def apply_ops(project: str, ops_path: str) -> int:
    ops, telops, planned, errors = plan(project, ops_path)
    print_header(project, len(ops), "apply")

    if errors:
        print_validation_errors(errors)
        return 1

    if not planned:
        print("No supported changes.")
        print("No files were written.")
        return 0

    print_plan(planned)

    not_applyable = [item for item in planned if item.type != "update_telop"]
    if not_applyable:
        print("Apply failed")
        for item in not_applyable:
            print(f"  - {item.op.get('id', item.type)} ({item.type}): apply is not supported in Phase 3")
        print()
        print("No files were written.")
        return 1

    next_telops = [dict(telop) for telop in telops]
    changed = False
    for item in planned:
        assert item.target_index is not None and item.before is not None and item.after is not None
        next_telops[item.target_index] = item.after
        if diff_fields(item.before, item.after):
            changed = True

    if not changed:
        print("No effective changes.")
        print("No files were written.")
        return 0

    path = telop_path(project)
    write_json(path, next_telops)
    print("Files changed:")
    print("  - src/data/telopData.json")
    return 0


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Dry-run or apply Cuerex edit ops.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    sub = parser.add_subparsers(dest="command", required=True)
    dry = sub.add_parser("dry-run", help="validate and preview edit ops without writing files")
    dry.add_argument("ops", help="Path to .cuerex/edit-ops.json")
    dry.add_argument("--project", default=".", help="Cuerex project root")
    apply = sub.add_parser("apply", help="validate and apply edit ops")
    apply.add_argument("ops", help="Path to .cuerex/edit-ops.json")
    apply.add_argument("--project", default=".", help="Cuerex project root")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        if args.command == "dry-run":
            return dry_run(os.path.abspath(args.project), os.path.abspath(args.ops))
        if args.command == "apply":
            return apply_ops(os.path.abspath(args.project), os.path.abspath(args.ops))
        raise EditOpsError(f"unknown command: {args.command}")
    except EditOpsError as exc:
        log(f"error: {exc}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
