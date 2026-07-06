> 🌐 Language: **日本語** | [English](./README.md)

# Cuerex ヘルパースクリプト

Cuerex スキルから Bash 経由で呼び出される Python ヘルパー群。Remotion プロジェクトが消費するデータファイルを生成するためのものです。ソース動画を一切変更せず、JSON のみを出力します。データコントラクトの全体像については `../ARCHITECTURE.md` を参照してください。

## セットアップ

```bash
# From the repository root:
python -m pip install -r requirements.txt

# Or from this scripts directory:
python -m pip install -r requirements.txt
```

**Python 3.10 以上**が必要です。

### システム依存: ffmpeg

`detect_vad.py`（および `transcribe.py` 内の Whisper の音声デコード）には、`PATH` 上に `ffmpeg` が必要です。

```bash
# macOS
brew install ffmpeg
# Debian/Ubuntu
sudo apt-get install ffmpeg
```

### 環境変数

| 変数 | 使用スクリプト | 用途 |
|----------|---------|---------|
| `ASSEMBLYAI_API_KEY` | `transcribe.py --diarize` | AssemblyAI 話者分離 |
| `GEMINI_API_KEY` or `GOOGLE_API_KEY` | `generate_images.py` | Gemini 画像生成 |

ローカル文字起こし（`--diarize` なしの `transcribe.py`）と `detect_vad.py` は API キー不要です。

---

## スクリプト

### `transcribe.py` — 音声 → `transcript.json`

デフォルトはローカルの faster-whisper。話者分離には AssemblyAI を使用。

```bash
python transcribe.py --input public/source/input.mp4 \
    --out transcript.json --model large-v3 [--lang ja] [--diarize]
```

| フラグ | デフォルト | 備考 |
|------|---------|-------|
| `--input` | — | 動画/音声ファイル（必須） |
| `--out` | — | 出力 `transcript.json`（必須） |
| `--model` | `large-v3` | faster-whisper モデル名 |
| `--lang` | `ja` | 言語コード |
| `--device` | `auto` | `auto` / `cpu` / `cuda` |
| `--compute-type` | `auto` | 例: `int8`, `float16`, `float32` |
| `--diarize` | off | AssemblyAI を使用; セグメントごとに `speaker` を付与 |

`Transcript` スキーマ（`{ language, duration, segments[] }` 形式）を出力します。セグメントごとに `id/start/end/text/words[]` を含みます。単語レベルのタイムスタンプは常に有効です。時刻はソース動画の秒数で表されます。

### `detect_vad.py` — 音声/無音 → `vad.json`

Silero VAD（`silero-vad` pip パッケージ経由、フォールバックとして `torch.hub` の `snakers4/silero-vad` を使用）。音声は ffmpeg で 16 kHz モノラル WAV に先に抽出されます。

```bash
python detect_vad.py --input public/source/input.mp4 --out vad.json \
    [--threshold 0.5] [--min-silence 0.4] [--min-speech 0.25]
```

`{ "duration": float, "speech": [{start,end}], "silence": [{start,end}] }` を秒単位で出力します。`silence` は `[0, duration]` 区間における `speech` の補集合です。cut スキルが消費します。

### `fix_transcript.py` — 誤字辞書の適用と拡張（stdlib のみ）

**修正モード** — `typo_dict.json`（誤→正）を全セグメントテキストと単語テキストに適用し、`transcript_fixed.json` を書き出し、各置換を `transcript_corrections.json` に追記します:

```bash
python fix_transcript.py --in transcript.json --dict typo_dict.json \
    --out transcript_fixed.json --log transcript_corrections.json
```

適用された各置換は `{from,to,reason:"dictionary",source:"dict",at:<ISO8601>}` の形式で追記されます。ログファイルが存在しない場合は作成され、既存のエントリは保持されます。

**学習モード** — LLM が見つけた修正を辞書にマージして辞書を育てます。入力は `{from,to}` の JSON 配列（例: Claude が書き出したもの）:

```bash
python fix_transcript.py --dict typo_dict.json --learn corrections_to_add.json
```

追加/更新されたエントリ数を表示します。外部依存なし。

### `watch_video.py` — ウォッチパック: キーフレーム + グリッド + MANIFEST (ffmpeg + Pillow)

素材動画を Claude が「見られる」**ウォッチパック**に変換します: ソース秒で命名されたシーン検出キーフレーム（`frames/t0012.4.jpg` = 12.4 秒）、`MM:SS.s` ラベル付きの時系列 3×3 コンタクトシートグリッド、既存の Cuerex transcript をタイムテキストとして埋め込んだ `MANIFEST.txt`。`/cuerex-cut` の前に `/cuerex-watch` が使用します。`PATH` 上に `ffmpeg`/`ffprobe` と Pillow が必要です。API キー不要。フレーム抽出/重複排除/グリッドの手法は [claude-real-video](https://github.com/HUANGCHIHHUNGLeo/claude-real-video)（MIT）を移植したものです。

```bash
python watch_video.py --input public/source/main.mp4 --out work/watch/main \
    --transcript transcript_fixed.json --why "撮り直しと視覚的な見せ場を把握"
```

| フラグ | デフォルト | 備考 |
|------|---------|-------|
| `--input` | — | 対象の動画ファイル（必須） |
| `--out` | — | ウォッチパック出力ディレクトリ（必須; 自動作成） |
| `--why` | — | 視聴レンズ。MANIFEST.txt の冒頭に記載 |
| `--transcript` | — | Cuerex `Transcript` JSON を `[MM:SS-MM:SS] text` 行として埋め込み |
| `--scene` | `0.30` | ffmpeg シーン変化しきい値 0..1（↓ でフレーム増） |
| `--interval` | `1.0` | 密度フロア: N 秒ごとに最低 1 フレームを保証 |
| `--max-frames` | `60` | 重複排除後の上限（タイムライン全体から均等間引き） |
| `--dedup` | `8` | 直近 4 フレームとの最小ピクセル差分 %（これ以下は重複扱い） |
| `--width` | `640` | フレームの**長辺**をこのサイズに縮小（縦動画対応） |
| `--grid` | `3x3` | コンタクトシートのレイアウト COLSxROWS |
| `--cell` | `480` | グリッドセルのバウンディングボックス px（縦横どちらも収まる） |

ffmpeg の 1 パスで、シーン変化 OR 密度フロア周期のフレームを時系列のまま抽出します。`showinfo` が各フレームの `pts_time` を報告するため、ファイル名がソース秒に対応します（パース失敗時は警告付きで連番にフォールバック）。重複排除は直近 4 保持フレームとの実ピクセル差分（16×16 RGB 縮小）です。静的なトーキングヘッド素材でパックが薄すぎる場合は `--dedup 3 --interval 0.5` を使ってください。進捗は stderr へ、stdout は JSON 1 個（`manifest`、`grids`、`framesDir`、`frameCount`、`duration`）です。

### `generate_images.py` — Gemini 画像生成

```bash
python generate_images.py --prompt "..." --out public/images/foo.png --format 16:9
```

`--format` は API のアスペクト比（`16:9`、`9:16`、`1:1`）に対応します。バッチモード:

```bash
python generate_images.py --batch jobs.json --format 9:16
# jobs.json: [{"prompt":"...","out":"public/images/x.png"}, ...]
# a per-job "format" overrides the CLI --format
```

画像バイトは `out` パスに書き込まれます。モデルは `--model` で上書き可能です（デフォルト: `gemini-2.5-flash-image`）。

### `chromakey.py` — グリーンスクリーン合成 → クリップ MP4 (ffmpeg)

グリーンスクリーンの前景を背景動画にクロマキー合成し、`public/clips/` 用のクリップ MP4 を生成します。`/cuerex-chromakey` が使用します。`PATH` 上に `ffmpeg` と `ffprobe` が必要です。API キー不要。

```bash
python chromakey.py --fg green.mov --bg background.mp4 \
    --out public/clips/keyed.mp4
```

前景が出力を主導します。結果は前景の**表示**サイズ（回転メタデータが考慮されるため、-90° の縦向きスマホクリップは正立した 1080×1920 になります）と尺を引き継ぎます。背景はカバーリング（センタークロップ）でスケールされ、前景より短い場合はループされます。

| フラグ | デフォルト | 備考 |
|------|---------|-------|
| `--fg` | — | 前景グリーンスクリーン動画（必須） |
| `--bg` | — | キーの背景動画（必須） |
| `--out` | — | 出力 MP4 パス（必須） |
| `--color` | `auto` | `auto` は背景をサンプリング; または `green`/`blue`/`0xRRGGBB` |
| `--similarity` | `0.09` | 0..1。↑ でグリーン除去量が増加; 被写体が侵食される場合は ↓ |
| `--blend` | `0.04` | 0..1。↑ でマット端を滑らかに |
| `--despill` | `1.0` | 0..1 スピル抑制（背景チャンネルをクランプ）; 0 で無効 |
| `--no-solidify` | off | マット固体化を無効化（後述） |
| `--solidify-floor` | `45` | アルファがこの値以下 → 透明（↑ で残ったスペックを除去） |
| `--solidify-gain` | `7` | 被写体の内部を不透明に押し上げる傾き |
| `--bg-start` | `0` | 背景の開始オフセット（秒） |
| `--audio` | `fg` | 保持する音声トラック: `fg` / `bg` / `none` |

`--color auto` は左上の背景パッチをサンプリングするため、純粋でないグリーンクロス（例: `0x8DD348`）でもきれいにキー抜きできます。**スピル抑制**と**マット固体化**はデフォルトで動作します。スピル抑制は背景チャンネル（緑/青）を他の2チャンネルの最大値にクランプするため、背景が髪の毛の端に照り返す縁を — 肌を赤くする（赤支配）ことも青シャツを色変させることもなく — 中和します。単純な `despill=type=green` では顔全体に色がつきます。固体化は被写体の内部を完全不透明に戻すため、スピルで染まった顔が明るい背景の上で**半透明**になりません。被写体が透けてしまう場合は `--similarity` を下げてから `--solidify-gain` を上げてください。髪の毛の端に緑が残る場合は `--despill` を 1.0 に向けて上げてください。各入力の最初の音声ストリームのみが取得されるため、余分な/壊れたスマホトラックは無視されます。進捗は stderr に出力されます。

### `version_output.py` — バージョン管理されたレンダリングスロット（stdlib のみ）

次の連番出力バージョン（`v1`、`v2`、...）を確保し、現在のデータファイルをスナップショットとして格納し、レンダリングスキルが以前のエクスポートを上書きせずにレンダリングできるよう、対象 MP4 パスを表示します:

```bash
OUT=$(python version_output.py)        # e.g. prints out/v3/final_v3.mp4
npx remotion render <CompositionId> "$OUT"
```

`out/vN/` を作成し、`data/*.ts` + `data/*.json`、`project-config.json`、`transcript_fixed.json`（存在する場合）、`manifest.json`（バージョン、タイムスタンプ、スナップショットファイル）を格納します。バージョン番号は既存の最高 `out/vN/` + 1 です。`--project DIR` で cwd 以外のプロジェクトルートを指定、`--out DIR` で出力ディレクトリを変更できます。進捗は stderr に出力され、MP4 パスのみが stdout に表示されます。外部依存なし。

### `edit_ops.py` — 編集操作のドライラン/適用（stdlib のみ）

`.cuerex/edit-ops.json` の検証、プレビュー、適用を行います。フェーズ 3 では `src/data/telopData.json` に対する `update_telop` のドライラン/適用と、`add_se` のドライランバリデーションをサポートします。ドライランはファイルを書き込みません。適用は同じバリデーションが通過した後にのみ書き込みます。

```bash
python scripts/edit_ops.py dry-run .cuerex/edit-ops.json --project .
python scripts/edit_ops.py apply .cuerex/edit-ops.json --project .
```

操作の例:

```json
[
  {
    "id": "op_001",
    "type": "update_telop",
    "targetId": "t12",
    "patch": { "template": "red", "animation": "charByChar" },
    "reason": "Make this telop more emphatic"
  }
]
```

SE ドライランの操作例:

```json
[
  {
    "id": "op_se_001",
    "type": "add_se",
    "at": 5.7,
    "src": "se/pop.mp3",
    "volume": 0.72,
    "reason": "Punctuate the punchline"
  }
]
```

ドライランと適用の両方がセマンティック差分を表示します:

```text
01. update_telop t12
    before: 00:00:14.860 - 00:00:16.720 "..."
    after : 00:00:14.860 - 00:00:16.720 "..."
    template  'cruelNavy' -> 'red'
    animation 'fadeOnly' -> 'charByChar'

Files that would change:
  - src/data/telopData.json

No files were written.
```

`add_se` のドライランは意図されたサウンドエフェクト挿入を表示します:

```text
01. add_se op_se_001
    reason: Punctuate the punchline
    at      00:00:05.700
    src     'se/pop.mp3'
    volume  0.72
    apply   not supported in Phase 3

Files that would change:
  - src/data/seData.ts
```

バリデーションには、ターゲット id の存在確認、許可された telop テンプレート/アニメーション値、非負の時刻、`end > start` の確認が含まれます。`add_se` はさらに `src/data/seData.ts` の存在、`public/` 配下の相対アセットパス、許可された音声拡張子、`public/se/pop.mp3` などのアセット存在確認、ボリューム範囲 `0..1` を検証します。サポートされていない操作タイプはフェーズ 3 では無視されずに失敗します。`apply` は `src/data/telopData.json` をアトミックに書き込み、バリデーション失敗時、パッチが no-op 時、または操作タイプがドライランのみの場合は何もしません。

### `merge_templates.py` — 共通/個別テンプレートのマージ（stdlib のみ）

プラットフォーム共通テンプレートとコンテンツ個別テンプレートをマージし、
`project-config.json` に入れるべきフィールドを生成します:

```bash
python scripts/merge_templates.py --common youtube-shorts --style variety-skit
python scripts/merge_templates.py --common youtube-shorts --style variety-skit \
  --config path/to/project-config.json --write
```

`theme` と `pacing` を deep merge し、`commonTemplate` と `styleTemplate` を記録します。
`--config --write` を使う場合、sources/clips などのプロジェクト固有フィールドは保持します。

### `render_catalog.py` — テロップ/エフェクトのサンプルカタログ（stdlib のみ）

CatalogTelop / CatalogEffect / CatalogPattern コンポジション経由で、テロップ
テンプレート(28)・アニメーション(19)・動画エフェクト(15)・編集パターン
(39、`presets/patterns.json`)を各1本の短尺MP4にレンダリングし、
代表クリップを GIF 化(ffmpeg)、一覧ページ `catalog/index.html` を生成します。
出力は gitignore 済み(いつでも再生成可)。公開する場合は `catalog/` だけを
R2/Pages へアップロードします。
カタログ: `docs/TELOP_EFFECT_CATALOG.ja.md`。

```bash
python3 scripts/render_catalog.py                 # 全部 (99本)
python3 scripts/render_catalog.py --index-only    # 動画再生成なしでHTMLだけ更新
python3 scripts/render_catalog.py --only pattern  # 編集パターンのみ
python3 scripts/render_catalog.py --only effect   # カテゴリ指定
python3 scripts/render_catalog.py --skip-gif      # MP4のみ
```

### `check_boundary.py` — エンジン/テンプレート分離ガード（stdlib のみ）

ARCHITECTURE.md の境界（「分離: 汎用エンジン vs プロジェクトサーフェス」）を強制します。コミット前にプラグインリポジトリのルートから実行してください:

```bash
python scripts/check_boundary.py        # exit 0 = pass, 1 = violation
```

以下の場合に失敗します: (a) `templates/remotion/src/cuerex/**` 配下のいずれかのファイルがプロジェクトデータゾーン（`import type … from ".../data/…"`）から*型*をインポートしている場合 — エンジンは `src/cuerex/contracts.ts` からコントラクトを取得する必要があります; または (b) プラグインリポジトリで git がメディア（`*.mov/mp4/mp3/wav/png/jpg/jpeg/…`）を追跡している場合。エンジンからデータの*値*をインポートすることは許可されています。`--repo DIR` で別のチェックアウトを指定できます。

---

## 注意事項

- すべてのスクリプトは `argparse` を使用し、進捗を **stderr** に出力（stdout/JSON 出力をクリーンに保つ）し、オプションの依存関係や API キーが不足している場合はトレースバックではなく明確なメッセージで失敗します。
- 出力ディレクトリは自動的に作成されます。
