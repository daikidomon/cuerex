#!/usr/bin/env python3
"""Render the human-browsable sample catalog (MP4/GIF + gallery HTML).

Renders one short clip per telop template / telop animation / video effect
using the CatalogTelop / CatalogEffect compositions in templates/remotion,
then writes an index.html gallery next to the clips.

Usage:
  python3 scripts/render_catalog.py                 # render everything
  python3 scripts/render_catalog.py --only telop    # one category
  python3 scripts/render_catalog.py --skip-gif      # MP4 only
  python3 scripts/render_catalog.py --out /path/dir # custom output dir

Output (default): <repo>/catalog/{telop,animation,effect}/<id>.mp4 + index.html
The catalog/ dir is gitignored — regenerate it any time; upload to R2/Pages if
you want a public gallery.
"""

from __future__ import annotations

import argparse
import html
import json
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
REMOTION_DIR = REPO / "templates" / "remotion"
ENTRY = "src/index.ts"
SCALE = "0.5"  # 1920x1080 comps -> 960x540 clips
TELOP_REGISTRY_JSON = REMOTION_DIR / "src" / "cuerex" / "telop" / "registry.json"

# --- Catalog definitions ------------------------------------------------------

def load_telop_registry() -> dict:
    if not TELOP_REGISTRY_JSON.exists():
        raise SystemExit(f"not found: {TELOP_REGISTRY_JSON}")
    data = json.loads(TELOP_REGISTRY_JSON.read_text(encoding="utf-8"))
    if not isinstance(data.get("templates"), list):
        raise SystemExit(f"invalid telop registry: {TELOP_REGISTRY_JSON}")
    return data


TELOP_REGISTRY = load_telop_registry()
TELOP_ITEMS = TELOP_REGISTRY["templates"]

GENRE_LABELS = {
    **TELOP_REGISTRY.get("genres", {}),
    "shorts": "ショート・縦型",
}

GENRE_TEXTS = {
    "classic": "これは定番テロップです",
    "business": "重要なのは継続することです",
    "news": "速報 新機能がリリース",
    "variety": "まさかの神展開!?",
    "cool": "その先の景色へ",
    "cute": "きょうも一日がんばろう",
}

# (animation id, English description + Japanese suffix)
ANIMATIONS = [
    ("none", "Hard cut-in, no animation（カット出し）"),
    ("fadeOnly", "Fade in/out（フェード）"),
    ("slideIn", "Slide up from below（下からスライド）"),
    ("slideFromLeft", "Slide in from the left（左からスライド）"),
    ("fadeFromLeft", "Fade in from the left（左からフェード）"),
    ("fadeFromRight", "Fade in from the right（右からフェード）"),
    ("fadeBlurFromBottom", "Rise from below with blur（下から＋ブラー）"),
    ("slideLeftFadeBlur", "Enter from the left with blur（左から＋ブラー）"),
    ("charByChar", "Typewriter, per-character fade（1文字ずつ表示）"),
    ("popIn", "Bounce-in with overshoot（ポップイン／バウンス登場）"),
    ("dropIn", "Drop from above, land with a bounce（落下バウンド）"),
    ("zoomPunch", "Big-to-small punch reveal（ドン出し）"),
    ("shake", "Continuous tremble（プルプル震え）"),
    ("rotateIn", "Rotate in with overshoot（回転イン）"),
    ("blurIn", "Sharpen from a blur（ブラーイン）"),
    ("wipeRight", "Masked reveal, left to right（ワイプ表示）"),
    ("tracking", "Letter-spacing settles in（字間トラッキング）"),
    ("pulse", "Continuous soft pulsing（パルス）"),
    ("charBounce", "Per-character hop reveal（1文字ずつ跳ねる）"),
]

EFFECTS = [
    "zoomIn", "zoomOut", "punchIn", "shake", "flashWhite", "flashBlack",
    "vignette", "monochrome", "sepia", "blur", "dreamGlow", "glitch",
    "focusLines", "sparkle", "lightLeak",
]

# Representative clips also exported as GIF (for README embedding).
GIFS = [
    ("telop", "varietyDouble"), ("telop", "cuteMaruPink"),
    ("telop", "coolMincho"), ("telop", "markerYellow"),
    ("telop", "hammerCallout"),
    ("animation", "popIn"), ("animation", "zoomPunch"),
    ("effect", "focusLines"), ("effect", "punchIn"),
]

QUICK_PICKS = [
    {
        "title": "軽いツッコミ",
        "category": "バラエティ",
        "asset": ("pattern", "tsukkomi-light"),
        "description": "短い返し、コメントの茶々入れ、会話の小さいオチ。",
        "snippet": '"template": "varietyYellow", "animation": "popIn"',
    },
    {
        "title": "ピコハン説明札",
        "category": "バラエティ",
        "asset": ("pattern", "piko-hammer-callout"),
        "description": "各パートの解決方法やオチをピコピコハンマーSEでビシッと見せる。",
        "snippet": '"template": "hammerCallout", "animation": "none"',
    },
    {
        "title": "強ツッコミ",
        "category": "バラエティ",
        "asset": ("pattern", "reaction-don"),
        "description": "衝撃発言、強いオチ、リアクションを大きく見せたい瞬間。",
        "snippet": '"template": "varietyDouble", "animation": "zoomPunch"',
    },
    {
        "title": "冒頭フック",
        "category": "ショート",
        "asset": ("pattern", "hook-dekamoji"),
        "description": "縦型の冒頭0〜2秒で視線を止める中央デカ文字。",
        "snippet": '"template": "popShadow", "animation": "zoomPunch"',
    },
    {
        "title": "強調ワード",
        "category": "解説",
        "asset": ("pattern", "kyocho-word"),
        "description": "結論、数字、専門用語など一語を残したい場面。",
        "snippet": '"template": "markerYellow", "animation": "zoomPunch"',
    },
    {
        "title": "要点積み上げ",
        "category": "解説",
        "asset": ("pattern", "point-tsumiage"),
        "description": "ポイント列挙、手順説明、比較項目の順次表示。",
        "snippet": '"template": "bizWhiteBand", "animation": "slideFromLeft"',
    },
    {
        "title": "章タイトル",
        "category": "解説",
        "asset": ("pattern", "chapter-card"),
        "description": "トピック転換、チャプター区切り、構成を見せる一枚。",
        "snippet": '"template": "bizNavyBand", "animation": "tracking"',
    },
    {
        "title": "ニュース帯",
        "category": "ニュース",
        "asset": ("pattern", "obi-news"),
        "description": "項目紹介、人物紹介、情報番組風のローワーサード。",
        "snippet": '"template": "newsLowerThird", "animation": "slideFromLeft"',
    },
    {
        "title": "速報",
        "category": "ニュース",
        "asset": ("pattern", "sokuhou"),
        "description": "緊急感、告知、速報パロディの赤帯演出。",
        "snippet": '"template": "breakingRed", "animation": "wipeRight"',
    },
    {
        "title": "回想",
        "category": "シネマ",
        "asset": ("pattern", "kaisou"),
        "description": "過去シーン、伏線回収、時制を切り替える演出。",
        "snippet": '"template": "coolMincho", "animation": "fadeOnly"',
    },
    {
        "title": "シネマタイトル",
        "category": "シネマ",
        "asset": ("pattern", "cinema-title"),
        "description": "Vlogの地名、オープニング、余韻のあるタイトル。",
        "snippet": '"template": "coolMincho", "animation": "blurIn"',
    },
    {
        "title": "かわいい強調",
        "category": "かわいい",
        "asset": ("pattern", "kirakira-pururun"),
        "description": "美容、ペット、キッズ向けの明るいポップ表現。",
        "snippet": '"template": "cuteMaruPink", "animation": "popIn"',
    },
    {
        "title": "心の声",
        "category": "バラエティ",
        "asset": ("pattern", "kokoro-no-koe"),
        "description": "本音、補足、画面端に小さく置きたい内心テロップ。",
        "snippet": '"template": "handwriting", "animation": "fadeOnly"',
    },
]

PATTERNS_JSON = REPO / "presets" / "patterns.json"
PATTERN_FPS = 30
PATTERN_BEAT_FRAME = 20  # the "beat" (atSec=0) lands here in the sample clip


def load_patterns() -> list[dict]:
    if not PATTERNS_JSON.exists():
        return []
    return json.loads(PATTERNS_JSON.read_text(encoding="utf-8"))["patterns"]


def pattern_props(p: dict) -> dict:
    telop = p.get("telop") or {}
    effects = [
        {
            "type": e["type"],
            "from": PATTERN_BEAT_FRAME + round(e.get("atSec", 0) * PATTERN_FPS),
            "dur": max(1, round(e.get("durSec", 1.0) * PATTERN_FPS)),
            "intensity": e.get("intensity", 0.5),
        }
        for e in p.get("effects", [])
    ]
    return {
        "label": p["id"],
        "text": telop.get("sampleText", "サンプルテロップ"),
        "template": telop.get("template", "whiteBlueV2"),
        "animation": telop.get("animation", "fadeOnly"),
        "telopFrom": PATTERN_BEAT_FRAME + round(telop.get("atSec", 0) * PATTERN_FPS),
        "effects": effects,
    }


def render(comp: str, props: dict, out: Path) -> bool:
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "npx", "remotion", "render", ENTRY, comp, str(out),
        f"--props={json.dumps(props, ensure_ascii=False)}",
        f"--scale={SCALE}", "--log=error",
    ]
    r = subprocess.run(cmd, cwd=REMOTION_DIR, capture_output=True, text=True)
    if r.returncode != 0:
        print(f"  FAILED: {out.name}\n{r.stdout[-1500:]}\n{r.stderr[-1500:]}")
        return False
    return True


def to_gif(mp4: Path, gif: Path) -> None:
    """High-quality palette-based GIF at 15fps, 480px wide."""
    filters = "fps=15,scale=480:-1:flags=lanczos"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(mp4),
         "-filter_complex",
         f"[0:v]{filters},split[a][b];[a]palettegen[p];[b][p]paletteuse",
         str(gif)],
        check=False,
    )


def write_index(out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)

    def e(value: object) -> str:
        return html.escape(str(value), quote=True)

    def card(cat: str, item_id: str, note: str, snippet: str, title: str | None = None) -> str:
        label = title or item_id
        search = " ".join([cat, item_id, note, snippet, label])
        return f"""
      <article class="card" data-kind="{e(cat)}" data-search="{e(search).lower()}">
        <video src="{cat}/{item_id}.mp4" autoplay loop muted playsinline></video>
        <div class="meta">
          <div class="row">
            <code class="id">{e(label)}</code>
            <span class="pill">{e(cat)}</span>
          </div>
          <span class="note">{e(note)}</span>
          <pre>{e(snippet)}</pre>
        </div>
      </article>"""

    def quick_pick(pick: dict) -> str:
        cat, item_id = pick["asset"]
        search = " ".join([
            "quick",
            pick["title"],
            pick["category"],
            cat,
            item_id,
            pick["description"],
            pick["snippet"],
        ])
        return f"""
      <article class="pick" data-kind="quick" data-search="{e(search).lower()}">
        <video src="{cat}/{item_id}.mp4" autoplay loop muted playsinline></video>
        <div class="pick-body">
          <div class="row">
            <h3>{e(pick["title"])}</h3>
            <span class="pill">{e(pick["category"])}</span>
          </div>
          <p>{e(pick["description"])}</p>
          <pre>{e(pick["snippet"])}</pre>
        </div>
      </article>"""

    telop_sections = []
    for genre, glabel in GENRE_LABELS.items():
        cards = "".join(
            card(
                "telop",
                item["id"],
                f'{item.get("label", item["id"])} ／ '
                f'{item.get("description", glabel)} ／ '
                f'推奨アニメ: {item["suggestedAnimation"]}',
                f'"template": "{item["id"]}", "animation": "{item["suggestedAnimation"]}"',
                title=f'{item["id"]} / {item.get("label", item["id"])}',
            )
            for item in TELOP_ITEMS if item.get("genre") == genre
        )
        if cards:
            telop_sections.append(f'<h3>{glabel}</h3><div class="grid">{cards}</div>')

    anim_cards = "".join(
        card("animation", a, note, f'"animation": "{a}"')
        for a, note in ANIMATIONS
    )
    effect_cards = "".join(
        card("effect", e, "intensity 0.5",
             f'{{ "type": "{e}", "start": 3.0, "end": 4.2 }}')
        for e in EFFECTS
    )
    quick_cards = "".join(quick_pick(p) for p in QUICK_PICKS)

    patterns = load_patterns()
    pattern_genres: dict[str, list] = {}
    for p in patterns:
        pattern_genres.setdefault(p.get("genre", "other"), []).append(p)
    pattern_sections = []
    for genre, plist in pattern_genres.items():
        glabel = GENRE_LABELS.get(genre, genre)
        cards = []
        for p in plist:
            telop = p.get("telop") or {}
            fx = " + ".join(e["type"] for e in p.get("effects", [])) or "なし"
            hint = (
                f'{p["label"]}\n'
                f'telop: {telop.get("template")} × {telop.get("animation")}\n'
                f'effects: {fx}\nSE: {p.get("se", "-")}'
            )
            cards.append(card("pattern", p["id"], f'{p.get("when", "")}', hint))
        pattern_sections.append(
            f'<h3>{glabel}</h3><div class="grid">{"".join(cards)}</div>'
        )
    pattern_html = (
        f'<h2>編集パターン（{len(patterns)}種）</h2>'
        '<p>テロップ×エフェクト×SEの定番コンボ。定義: presets/patterns.json ／ '
        '詳細: docs/EDIT_PATTERNS.ja.md</p>'
        + "".join(pattern_sections)
        if patterns else ""
    )

    page_html = f"""<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cuerex よく使うテンプレート集</title>
<style>
  :root {{
    color-scheme: dark;
    --bg:#11151b; --panel:#1b222c; --panel2:#222b36; --text:#eef3f7;
    --muted:#9eacba; --line:#33404e; --accent:#73d2ff; --accent2:#ffd166;
  }}
  * {{ box-sizing:border-box; }}
  body {{
    font-family:"Hiragino Kaku Gothic ProN", "Yu Gothic", system-ui, sans-serif;
    background:var(--bg); color:var(--text); margin:0;
  }}
  main {{ width:min(1240px, calc(100vw - 32px)); margin:0 auto; padding:36px 0 56px; }}
  header {{
    display:flex; justify-content:space-between; gap:24px; align-items:end;
    padding-bottom:24px; border-bottom:1px solid var(--line);
  }}
  h1 {{ margin:0 0 10px; font-size:clamp(30px, 5vw, 54px); line-height:1; letter-spacing:0; }}
  h2 {{ margin:44px 0 14px; border-bottom:2px solid var(--line); padding-bottom:10px; font-size:24px; letter-spacing:0; }}
  h3 {{ color:#cfe0ef; margin:26px 0 12px; letter-spacing:0; }}
  p {{ color:var(--muted); line-height:1.7; margin:0; }}
  .count {{ color:var(--muted); font-size:13px; text-align:right; white-space:nowrap; }}
  .toolbar {{
    position:sticky; top:0; z-index:4; display:flex; gap:10px; flex-wrap:wrap;
    padding:14px 0; background:rgba(17,21,27,.94); backdrop-filter:blur(12px);
  }}
  input[type="search"] {{
    flex:1 1 260px; min-height:42px; border:1px solid var(--line); border-radius:6px;
    padding:0 14px; background:#0d1117; color:var(--text); font-size:15px;
  }}
  .filters {{ display:flex; flex-wrap:wrap; gap:8px; }}
  .filter {{
    min-height:42px; border:1px solid var(--line); border-radius:6px; padding:0 12px;
    background:var(--panel); color:var(--text); cursor:pointer; font-weight:650;
  }}
  .filter.active {{ background:var(--accent); color:#071018; border-color:var(--accent); }}
  .pick-grid {{ display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:16px; }}
  .grid {{ display:grid; grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); gap:16px; }}
  .pick, .card {{ background:var(--panel); border:1px solid var(--line); border-radius:8px; overflow:hidden; }}
  .pick video, .card video {{ width:100%; display:block; aspect-ratio:16/9; background:#06080b; }}
  .pick-body, .meta {{ padding:12px 14px 14px; }}
  .row {{ display:flex; align-items:center; justify-content:space-between; gap:12px; }}
  .row h3 {{ margin:0; font-size:18px; }}
  .id {{ font-size:15px; color:var(--accent); font-weight:bold; }}
  .pill {{ flex:0 0 auto; display:inline-flex; align-items:center; min-height:24px; padding:0 8px; border-radius:999px; background:var(--panel2); color:#c9d5e2; font-size:12px; }}
  .note {{ display:block; min-height:34px; margin-top:8px; font-size:12px; color:var(--muted); line-height:1.45; }}
  pre {{
    margin:10px 0 0; background:#0d1117; border:1px solid #27313d; padding:9px 10px;
    border-radius:6px; font-size:11px; color:#b7d7a8; line-height:1.45; overflow-x:auto;
  }}
  .hidden {{ display:none !important; }}
  @media (max-width:760px) {{
    main {{ width:min(100vw - 24px, 560px); padding-top:24px; }}
    header {{ display:block; }}
    .count {{ margin-top:12px; text-align:left; }}
    .toolbar {{ position:static; }}
  }}
</style></head><body>
<main>
<header>
  <div>
    <h1>Cuerex よく使うテンプレート集</h1>
    <p>テロップ、アニメーション、動画エフェクト、編集パターンの公開カタログ。</p>
  </div>
  <div class="count">{len(QUICK_PICKS)} picks<br>{len(TELOP_ITEMS)} telops / {len(ANIMATIONS)} animations / {len(EFFECTS)} effects / {len(patterns)} patterns</div>
</header>
<nav class="toolbar" aria-label="catalog filters">
  <input id="search" type="search" placeholder="ID・用途・テンプレート名で検索">
  <div class="filters">
    <button class="filter active" type="button" data-filter="all">All</button>
    <button class="filter" type="button" data-filter="quick">Picks</button>
    <button class="filter" type="button" data-filter="telop">Telop</button>
    <button class="filter" type="button" data-filter="animation">Animation</button>
    <button class="filter" type="button" data-filter="effect">Effect</button>
    <button class="filter" type="button" data-filter="pattern">Pattern</button>
  </div>
</nav>
<h2>まず使う定番</h2>
<div class="pick-grid">{quick_cards}</div>
<h2>テロップテンプレート（{len(TELOP_ITEMS)}種）</h2>
{"".join(telop_sections)}
<h2>テロップアニメーション（{len(ANIMATIONS)}種）</h2>
<div class="grid">{anim_cards}</div>
<h2>動画エフェクト（{len(EFFECTS)}種）</h2>
<div class="grid">{effect_cards}</div>
{pattern_html}
</main>
<script>
const search = document.querySelector("#search");
const filters = Array.from(document.querySelectorAll(".filter"));
const items = Array.from(document.querySelectorAll("[data-kind]"));
let active = "all";

function applyFilters() {{
  const q = search.value.trim().toLowerCase();
  for (const item of items) {{
    const kind = item.dataset.kind;
    const matchesKind = active === "all" || kind === active;
    const matchesText = !q || item.dataset.search.includes(q);
    item.classList.toggle("hidden", !(matchesKind && matchesText));
  }}
}}

for (const button of filters) {{
  button.addEventListener("click", () => {{
    active = button.dataset.filter;
    filters.forEach((b) => b.classList.toggle("active", b === button));
    applyFilters();
  }});
}}
search.addEventListener("input", applyFilters);
</script>
</body></html>"""
    (out_dir / "index.html").write_text(page_html, encoding="utf-8")


COMP_BY_CATEGORY = {
    "telop": "CatalogTelop",
    "animation": "CatalogTelop",
    "effect": "CatalogEffect",
    "pattern": "CatalogPattern",
}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["telop", "animation", "effect", "pattern"])
    ap.add_argument("--skip-gif", action="store_true")
    ap.add_argument("--index-only", action="store_true", help="rewrite index.html without rendering clips")
    ap.add_argument("--out", default=str(REPO / "catalog"))
    args = ap.parse_args()

    out_dir = Path(args.out)
    if args.index_only:
        write_index(out_dir)
        print(f"Done. Gallery: {out_dir / 'index.html'}")
        return 0

    jobs: list[tuple[str, str, dict]] = []  # (category, id, props)

    if args.only in (None, "telop"):
        for item in TELOP_ITEMS:
            t = item["id"]
            genre = item.get("genre", "classic")
            anim = item["suggestedAnimation"]
            jobs.append(("telop", t, {
                "template": t, "animation": anim,
                "label": t,
                "text": item.get("sampleText") or GENRE_TEXTS.get(genre, "サンプルテロップ"),
            }))
    if args.only in (None, "animation"):
        for a, _note in ANIMATIONS:
            jobs.append(("animation", a, {
                "template": "whiteBlueV2", "animation": a,
                "label": a, "text": "Animation Sample",
            }))
    if args.only in (None, "effect"):
        for e in EFFECTS:
            jobs.append(("effect", e, {"type": e, "label": e, "intensity": 0.5}))
    if args.only in (None, "pattern"):
        for p in load_patterns():
            jobs.append(("pattern", p["id"], pattern_props(p)))

    print(f"Rendering {len(jobs)} sample clips -> {out_dir}")
    failed = []
    for n, (cat, item_id, props) in enumerate(jobs, 1):
        comp = COMP_BY_CATEGORY[cat]
        out = out_dir / cat / f"{item_id}.mp4"
        print(f"[{n}/{len(jobs)}] {cat}/{item_id}")
        if not render(comp, props, out):
            failed.append(f"{cat}/{item_id}")

    if not args.skip_gif and shutil.which("ffmpeg"):
        gif_dir = out_dir / "gif"
        gif_dir.mkdir(parents=True, exist_ok=True)
        for cat, item_id in GIFS:
            mp4 = out_dir / cat / f"{item_id}.mp4"
            if mp4.exists():
                print(f"gif: {cat}/{item_id}")
                to_gif(mp4, gif_dir / f"{cat}-{item_id}.gif")

    write_index(out_dir)
    print(f"\nDone. Gallery: {out_dir / 'index.html'}")
    if failed:
        print(f"FAILED ({len(failed)}): {', '.join(failed)}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
