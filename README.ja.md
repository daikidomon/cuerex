> 🌐 Language: **日本語** | [English](./README.md)

# Cuerex🦖

Cuerex は、1本の素材動画（話している人の映像）を、**連結した9つのスキル**
（＋任意のクリップ生成1ステップ）で仕上げMP4にする Claude Code プラグインです。
各スキルはスラッシュコマンドとして実行します。土台は
[Remotion](https://www.remotion.dev/)。各スキルは小さな **TypeScript データファイル**
を生成（または成長）させ、Remotion のコンポジションがレンダリング時にそれを読み込みます。

## データ駆動の思想

**スキルは素材動画を一切書き換えません。** カット、テロップ、挿入画像、効果音は
すべて *データ* として表現し、レンダリング時に合成します。元の
`public/source/input.mp4` は読み取り専用です。

その結果:
- 各ステップは **やり直し可能** — スキルを再実行すればデータファイルが書き直されるだけ。
- パイプラインは **可視化されている** — `src/data/*.ts` を開けば編集内容が一目でわかる。
- 同じデータが **任意のフォーマット**（16:9 / 9:16 / 1:1）にレンダリングできる
  （`project-config.json` の1フィールドを変えるだけ）。
- 反復修正は `.cuerex/edit-requests.json` と `.cuerex/edit-ops.json` で計画し、
  dry-run の意味差分を確認してから `src/data/*` に適用できる。

各スキルは3種類の処理をまとめます: ヘルパー **Python スクリプト**の実行（プラグインの
`scripts/`）、Claude による **LLM 推論**（誤字修正、カット点選択、テロップの
テンプレート/アニメーション選択、画像挿入点の検出、効果音選択）、そして Remotion
プロジェクトへの **TypeScript データファイル**の書き込みです。

## ランタイムとテンプレートデータ

生成された Remotion プロジェクトでは、Cuerex が保守する描画ロジックを
`src/cuerex/` に集約します。対象は設定解決、タイムライン変換、共通レイヤー、
テロップ描画です。プロジェクト固有の状態は `project-config.json` と
`src/data/*.ts` に置き、スキルは主にこの範囲を書き換えます。新しい用途は
Remotion テンプレートの複製ではなく、`presets/common/*.json`、
`presets/styles/*.json`、`editmodes/*.json`、生成データで表現します。

## インストール

1. `.claude-plugin/plugin.json` を含むディレクトリになるよう、本プラグインを
   clone またはコピーします。
2. Claude Code プラグインとして登録します（プラグインマーケットプレイス/設定、または
   Claude Code のプラグインディレクトリへ配置）。登録するとスキルが `/cuerex-*`
   スラッシュコマンドとして現れます。
3. ローカルの前提パッケージを入れます:

   ```bash
   cd /path/to/cuerex
   python3 -m venv .venv
   source .venv/bin/activate
   python -m pip install --upgrade pip
   python -m pip install -r requirements.txt
   ```

   ルートの `requirements.txt` は `scripts/requirements.txt` を参照します。
   Python ヘルパーで使う `faster-whisper`、`assemblyai`、`torch`、
   `torchaudio`、`silero-vad`、`google-genai`、`soundfile`、`numpy` などは
   ここで入ります。
4. システム/実行環境の前提も用意します:

   ```bash
   # macOS
   brew install ffmpeg

   # Debian/Ubuntu
   sudo apt-get install ffmpeg

   node --version  # 22+ が必要
   npm --version
   ```

   話者分離を使う場合だけ `ASSEMBLYAI_API_KEY`、画像生成を使う場合だけ
   `GEMINI_API_KEY` または `GOOGLE_API_KEY` を設定します。任意の
   `/cuerex-clip-gen` ステップは追加で `npx hyperframes`
   （[HyperFrames](https://github.com/heygen-com/hyperframes)）を使います
   （インストール不要・Node 22+ と ffmpeg が必要）。

同梱アセットへのパスは `${CLAUDE_PLUGIN_ROOT}` を使います。例:
`${CLAUDE_PLUGIN_ROOT}/scripts/transcribe.py`、
`${CLAUDE_PLUGIN_ROOT}/templates/remotion/`。

## 使い方（クイックスタート）

すべて Claude Code 上でスキルを順に実行して進めます。素材動画を Claude に渡して:

```text
/cuerex-init            # ヒアリング: 共通テンプレート, 個別テンプレート, 名前, 素材パス, 言語, 話者分離
/cuerex-transcribe      # → transcript.json
/cuerex-transcript-fix  # → transcript_fixed.json（+ typo_dict.json を成長）
/cuerex-watch           # 任意 → work/watch/（Claude が素材を視聴: キーフレームグリッド + カット所見）
/cuerex-cut             # → src/data/cutData.ts
/cuerex-subtitles       # → src/data/telopData.ts（+ segmentTitleData.ts）
/cuerex-image-gen       # → src/data/insertImageData.ts（+ public/images/）
/cuerex-clip-gen        # 任意 → src/data/insertClipData.ts（+ public/clips/）
/cuerex-se              # → src/data/seData.ts
/cuerex-effects         # 任意 → src/data/effectData.ts（ズーム/揺れ/集中線...）
/cuerex-render          # npm run dev（Studio）/ レンダリング → out/vN/final_vN.mp4
```

生成された Remotion プロジェクトは `projects/<projectName>/` に置きます。その中の
大きなローカル素材や解析用の作業ファイルは Git 管理から外します。

各ステップは確認・調整できるデータファイルを書き出します。いつでも再実行でき、
その場合はデータファイルが書き直されるだけです。各ステップの詳細（厳密なコマンド・
入出力）は各 `skills/cuerex-*/SKILL.md`、スクリプト単位の使い方は `scripts/README.md`、
データ契約は `ARCHITECTURE.md` にあります。

## edit ops と editor での反復修正

Cuerex は `cuerex-editor` と組み合わせて、次のループで使えます。

```text
Cuerex へ指示 -> データファイル生成 -> editor で確認/手動修正
-> 時刻付きAI指示 -> edit ops -> dry-run/apply -> 再確認
```

`edit ops` はレンダー層ではありません。`update_telop`、`add_se`、
`update_bgm`、`add_insert_clip` など、`src/data/*` を更新するための検証済み
操作です。OSS 利用者は適用前に dry-run の意味差分を確認できます。有料 editor は、
繰り返しエンコードして確認する手間を減らすための視覚タイムライン/音声プレビューを
提供します。詳細な契約は `ARCHITECTURE.md` にあります。

## 共通テンプレート / 個別テンプレート

`/cuerex-init` では **共通テンプレート** と **個別テンプレート** を選びます。Remotion
テンプレートは1つのままで、プラットフォーム別の安全配置と、企画別の見た目を
**データ**として `project-config.json` にマージします。

| 種別 | 例 | 役割 |
|------|----|------|
| 共通テンプレート | `youtube-shorts`, `tiktok-vertical`, `instagram-reels`, `youtube-landscape` | フォーマット/fps、フォント倍率、テロップ位置、セーフエリア、最大幅 |
| 個別テンプレート | `variety-skit`, `explainer`, `business-talk` | テロップ色/テンプレート、アニメーション、見出しスタイル、pacing |

旧 `presets/*.json` は結合済みプリセットとして互換維持しています。新規追加は
`presets/common/*.json` または `presets/styles/*.json` に置きます（スキーマは
`presets/README.md`）。

## パイプライン（9スキル + 任意のクリップ生成）

```
  /cuerex-init           ヒアリング → templates/remotion をコピー → project-config.json
        │                   → public/source/input.mp4 → npm install
        ▼
  /cuerex-transcribe     transcribe.py（Whisper large-v3, --diarize）
        │                   → transcript.json
        ▼
  /cuerex-transcript-fix fix_transcript.py（辞書パス）+ Claude LLM パス
        │                   → transcript_fixed.json ; typo_dict.json を成長
        ▼                   （+ transcript_corrections.json）
  /cuerex-cut            detect_vad.py + Claude → src/data/cutData.ts
        │                   （VAD + LLM で自然な“間”を残す）
        ▼
  /cuerex-subtitles      Claude が分割 + テンプレート + アニメーション
        │                   → src/data/telopData.ts（+ segmentTitleData.ts）
        ▼
  /cuerex-image-gen      Claude のプロンプト + generate_images.py（Gemini, format）
        │                   → src/data/insertImageData.ts + public/images/*
        ▼
  /cuerex-clip-gen       Claude が HTML 作成 + HyperFrames レンダリング（任意）
        │  （任意）          → src/data/insertClipData.ts + public/clips/*
        ▼
  /cuerex-se             Claude がビートを対応付け → src/data/seData.ts（public/se/*）
        │
        ▼
  /cuerex-effects        Claude がビートを対応付け → src/data/effectData.ts（任意）
        │  (任意)           パンチイン / 画面揺れ / フラッシュ / 集中線 / 色調
        ▼
  /cuerex-render         npm run dev（Studio）/ レンダリング → out/vN/final_vN.mp4
                            7レイヤー合成・フォーマット切替・バージョン付き出力
```

レンダリングは毎回 `out/vN/`（連番）に出力され、過去の書き出しを上書きしません。各
バージョンには MP4 とその時点のデータスナップショットが同梱されます。

## レイヤー合成（奥 → 手前）

1. **CompositionLayer** — main/sub を `compositionData` に従って合成。`cutData` で時間ワープ（映像はmute）。下記「編集モード」参照。
2. **InsertImageLayer** — `insertImageData.ts`。
3. **InsertClipLayer** — `insertClipData.ts`（HyperFrames のモーションクリップ・任意）。
   （1〜3 は **VideoEffects**（`effectData.ts`・15種: ズーム、揺れ、フラッシュ、
   集中線、色調、キラキラ）でラップ — 映像のみ、テロップには掛からない。）
4. **TelopLayer** — `telopData.ts`（28テンプレート・19アニメーション —
   docs/TELOP_EFFECT_CATALOG.ja.md、編集パターンレシピは
   presets/patterns.json + docs/EDIT_PATTERNS.ja.md）。
5. **SegmentTitleLayer** — `segmentTitleData.ts`（上部のシーンヘッダー。`pill`/`chip`/`bar`/`eraYellow` などのスタイルは個別テンプレート由来）。
6. **AudioTrackLayer** — 選択した `audioTrack`（外部/sub/main）を時間ワープして再生。
7. **BgmLayer** — `bgmData.ts`（音声）。
8. **SeLayer** — `seData.ts`（音声・最前面）。

## 編集モード（editMode）

**編集モード**は大きなソース構成を決める軸です。共通/個別テンプレートとは独立して `/cuerex-init` で指定します。

- **`solo`** — 1動画・全画面（既定・後方互換）。
- **`compose`** — 同期した複数ソースを配置する Composer Core。具体的なレイアウトは `composer.template`（`fixed-pip`、`dualcam-basic`、`screencast`、`vlog`、`interview` など）で選ぶ。

Composer テンプレートはすべて同じ `compositionData` を出力するのでレンダラは共通。`vlog` や `dualcam-basic` は中核モードではなくテンプレート/レシピとして扱う。`editmodes/README.md` と `docs/COMPOSE_DESIGN.md` 参照。

**クリップ連結**: editMode と直交して、ベース映像を**複数クリップの順次連結**にできる（連結/並べ替え/トリムを全部データで。各 `cutData` セグメントが `clipId` を持つ）。単一素材はクリップ1個の特殊例。クリップは静止**画像カード**（`type:"image"`）にもでき、冒頭の**サムネ/カバー**を先頭クリップとして置ける（`/cuerex-thumbnail`、`ThumbnailCard` コンポジションで生成）。`docs/CLIP_TIMELINE_DESIGN.md` 参照。

## フォーマット

| フォーマット | 幅 × 高さ | ラベル |
|--------------|-----------|--------|
| 16:9 | 1920 × 1080 | YouTube（横） |
| 9:16 | 1080 × 1920 | Shorts/Reels（縦） |
| 1:1  | 1080 × 1080 | Instagram（正方形） |

fps の既定は 30。完全なデータ契約（ファイル構成・TypeScript 型・ヘルパースクリプト・
編集タイムラインの対応付け）は `ARCHITECTURE.md` を参照してください。
