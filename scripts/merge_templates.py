#!/usr/bin/env python3
"""Merge Cuerex common/style templates into project config data.

The output is a JSON object containing the fields that should be copied into
project-config.json: format/fps, commonTemplate/styleTemplate, theme, and pacing.
When --config and --write are provided, those fields are applied to the config
file in place while preserving unrelated project fields such as sources/clips.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
PRESETS = ROOT / "presets"


def read_json(path: Path) -> dict[str, Any]:
    try:
        with path.open("r", encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        raise SystemExit(f"not found: {path}") from None
    if not isinstance(data, dict):
        raise SystemExit(f"expected object: {path}")
    return data


def deep_merge(a: dict[str, Any], b: dict[str, Any]) -> dict[str, Any]:
    out = dict(a)
    for key, value in b.items():
        if isinstance(value, dict) and isinstance(out.get(key), dict):
            out[key] = deep_merge(out[key], value)
        else:
            out[key] = value
    return out


def load_template(kind: str, template_id: str) -> dict[str, Any]:
    return read_json(PRESETS / kind / f"{template_id}.json")


def template_payload(common_id: str, style_id: str) -> dict[str, Any]:
    common = load_template("common", common_id)
    style = load_template("styles", style_id)

    theme = deep_merge(common.get("theme", {}), style.get("theme", {}))
    pacing = deep_merge(common.get("pacing", {}), style.get("pacing", {}))

    payload: dict[str, Any] = {
        "commonTemplate": common_id,
        "styleTemplate": style_id,
        "theme": theme,
    }
    if "format" in common:
        payload["format"] = common["format"]
    if "fps" in common:
        payload["fps"] = common["fps"]
    if pacing:
        payload["pacing"] = pacing
    return payload


def apply_payload(config: dict[str, Any], payload: dict[str, Any]) -> dict[str, Any]:
    out = dict(config)
    for key in ("commonTemplate", "styleTemplate", "format", "fps"):
        if key in payload:
            out[key] = payload[key]
    if "theme" in payload:
        out["theme"] = deep_merge(out.get("theme", {}), payload["theme"])
    if "pacing" in payload:
        out["pacing"] = deep_merge(out.get("pacing", {}), payload["pacing"])
    return out


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--common", required=True, help="common template id")
    p.add_argument("--style", required=True, help="style template id")
    p.add_argument("--config", help="project-config.json to update or preview")
    p.add_argument("--write", action="store_true", help="write changes to --config")
    args = p.parse_args()

    payload = template_payload(args.common, args.style)

    if args.config:
        config_path = Path(args.config)
        config = read_json(config_path)
        payload = apply_payload(config, payload)
        if args.write:
            config_path.write_text(
                json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )

    print(json.dumps(payload, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
