> 🌐 Language: **日本語** | [English](./COMPOSE_DESIGN.md)

# Cuerex Composer — 設計

ステータス：**基盤実装済み**、テンプレートを拡張中。スコープ：`compose`
編集モードと、`compositionData` を生成する Composer テンプレート。
自動音声同期は引き続きスコープ外で、手動オフセットを基準にする。

## 1. 目的

`compose` は Cuerex のマルチソース編集モードであり、同期した複数ソースを時間軸上に配置する抽象レイヤー **Composer** を有効にする。**メイン動画**、オプションの**サブ動画**、オプションの**外部音声トラック**を渡し、Composer テンプレートが初稿レイアウトを生成する。

Composer Core は意図的に抽象的に保つ：

- **sources**: `main`、任意の `sub`、任意の `audio`
- **layouts**: full、pip、split、任意 rect
- **timing**: 編集済みタイムライン上の `start` / `end`
- **sync**: main クロックに対する手動オフセット
- **style**: fit、radius、border、将来の transition

具体的な振る舞いは **Composer テンプレート** に置く。`fixed-pip`、
`dualcam-basic`、`screencast`、`vlog`、`interview` などが該当する。
例えば `vlog` は特定の編集スタイルのテンプレート/レシピであり、レンダラの中核機能ではない。

哲学（不変）：**AI はデータを提案し、人間がキュレーションする。** スキルはソースメディアを変更しない；すべての編集はデータであり、レンダリング時に合成される。

## 2. 3 つの独立した軸

Composer は独立したプロジェクト軸で設定される：

| 軸 | 決定内容 | 設定箇所 |
|------|---------|--------|
| `commonTemplate` | プラットフォーム寸法 / 安全なテロップ配置 | 既存 |
| `styleTemplate` | テロップスタイル / pacing デフォルト | 既存 |
| **`editMode`** | **大きなソース構成** | **新規** |
| **`composer.template`** | **マルチソース初稿レイアウトのレシピ** | **compose 用** |

`editMode` は編集時に渡される（§9 参照）。`compose` はマルチソース用モード；
`solo`（main のみ、現在の動作）は後方互換のデフォルト。`vlog` や `dualcam`
を `editMode` に増やすのではなく、`composer.template` で表現する。

## 3. ソースモデル（`project-config.json`）

単一の `sourceVideo` フィールドが、3 スロットの `sources` オブジェクトに汎化される。

```jsonc
{
  // ...existing projectName / format / fps / language / whisperModel / etc...
  "editMode": "compose",                  // "solo" | "compose"
  "sources": {
    "main":  "public/source/main.mp4",    // 動画1 — required
    "sub":   "public/source/sub.mp4",     // 動画2 — optional for Composer
    "audio": "public/source/narration.wav"// 音声 — optional external track
  },
  "sync":  { "subOffsetSec": 0, "audioOffsetSec": 0 }, // align to main clock
  "audioTrack": "audio",                  // "audio" | "main" | "sub"
  "composer": {
    "template": "fixed-pip",              // fixed-pip | dualcam-basic | screencast | vlog | interview
    "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } }
  }
}
```

- **マスタークロック = `main`。** すべての `cutData`/`compositionData` のソース時刻は**main の秒数**で表される。スロットのファイル時刻 = `masterTime − sync.<slot>OffsetSec`（つまり `subFileTime = master − subOffsetSec`）。main のオフセットは暗黙的に 0。
- **`audioTrack`** は再生する音声を選択する。`"audio"` → 外部ファイルが再生され、すべての動画はミュートされる。`"main"`/`"sub"` → そのソースの埋め込み音声が再生され、他はミュート、外部ファイルは不要。
- **`composer.template`** はレイアウトのレシピを選ぶ。テンプレートが違っても書き出す契約は同じ `compositionData`。
- **`composer.params`** はテンプレートのデフォルトをオーバーライドする（`theme` と同様にマージ）。旧 `modeParams.pip` は pip パラメータの互換エイリアスとして引き続き受け付ける。

### 後方互換性（必須要件）

- `sourceVideo` はあるが `sources` がない旧設定 → `sources.main = sourceVideo`、`editMode = "solo"`、`audioTrack = "main"` として扱う。
- `compositionData` ファイルがない → `CompositionLayer` はタイムライン全体で `main` をフルレンダリングする（= 現在の `BaseVideoLayer` の動作）。既存プロジェクトはそのままレンダリングされる。

## 4. 統一コンポジションコントラクト

すべての Composer テンプレートは「いつ、どのソースを、どのボックスに」に集約される。1 つのデータファイルがすべてを表現し、`fixed-pip` は単純な単一セグメント、`dualcam-basic` や `vlog` は複数セグメントを出せる。

```ts
// src/data/compositionData.ts — times in EDITED-timeline seconds
export type Slot = "main" | "sub";
export type Box = "full" | "pip" | "leftHalf" | "rightHalf";

export interface Region {
  source: Slot;
  box: Box;
  rect?: { xPct: number; yPct: number; wPct: number; hPct: number }; // 0..1 override
  fit?: "cover" | "contain";          // default: full→cover, pip→cover
  radiusPx?: number;                  // pip rounded corners
  borderPx?: number;                  // pip border
  // paint order = array order; later regions draw on top (pip after full)
}
export interface CompositionSegment {
  id: string; start: number; end: number; regions: Region[];
}
export const compositionData: CompositionSegment[];
```

`fixed-pip` テンプレートの出力（1 つの全尺セグメント）：

```ts
export const compositionData: CompositionSegment[] = [
  { id: "c1", start: 0, end: <editedDuration>, regions: [
    { source: "main", box: "full" },
    { source: "sub",  box: "pip", radiusPx: 12, borderPx: 2 },
  ]},
];
```

`solo` 相当（またはファイルなし）：`[{ regions: [{ source: "main", box: "full" }] }]`。

### Box → rect の解決（レンダリング時）

| Box | rect（フレームの割合） |
|-----|--------------------------|
| `full` | 0, 0, 1, 1 |
| `leftHalf` / `rightHalf` | 0,0,.5,1 / .5,0,.5,1 |
| `pip` | `composer.params.pip.position` + `widthPct` から算出。デフォルト 3% マージン付き；高さは `widthPct × frameAspect ÷ sourceAspect`（または固定ボックスへの `fit:cover`）|

アスペクト比の不一致（例：9:16 の pip ボックスに 16:9 の sub）は `fit:cover`（クロップ）で吸収される — 顔出し/人物に自然。`rect` を使えばパワーユーザーが任意に配置できる。

## 5. `editMode` レジストリ（公式、バンドル）

モードは `editmodes/*.json` に置かれる（テンプレートと同じ「公式のみ」モデル）。モードは必要なソース、デフォルトの音声ルーティング、`compositionData` を生成するスキル、Composer のデフォルトを宣言する。

```jsonc
// editmodes/compose.json
{ "id": "compose", "label": "Composer（複数ソース合成）",
  "requires": ["main"], "optional": ["sub", "audio"],
  "audioTrack": "audio",
  "decisionSkill": "cuerex-compose",
  "composer": {
    "template": "fixed-pip",
    "templates": ["fixed-pip", "dualcam-basic", "screencast", "vlog", "interview"],
    "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } }
  },
  "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } } }
```
```jsonc
// editmodes/solo.json
{ "id": "solo", "label": "1カメラ（トーク）",
  "requires": ["main"], "optional": [], "audioTrack": "main",
  "decisionSkill": null, "params": {} }
```

## 6. `/cuerex-compose` スキル

`/cuerex-compose` は Composer テンプレートジェネレータである。`composer.template`、`editedDuration`（`cutData` を介した `timeline.ts` から）、ユーザーが指定したレイアウト意図を読み、`compositionData` を出力する。`sources.sub` が存在しない場合は main フルのみを出力する（solo 相当に縮退）。`/cuerex-cut` の後に実行。

テンプレート例：
- `fixed-pip`: 1 つの全尺セグメント = main full + sub pip。
- `dualcam-basic`: main を主にしつつ、指定区間で sub を pip/full/split/hidden として出す。
- `screencast`: screen/main + presenter/sub の初期配置。
- `vlog`: vlog 風の A/B カメラや状況カットのための具体的なスタイルレシピ。
- `interview`: インタビュー素材向けの交互表示や分割表示。

書き出す契約（`compositionData.ts`）は変わらない。

## 7. Remotion の変更（ローカル）

- **`BaseVideoLayer` → `CompositionLayer`。** `compositionData` を読み込む。アルゴリズム：各コンポジションセグメントで各リージョンを処理し、セグメントの編集済み区間を `segmentMap`（カット）エントリと交差させる；各交差部分で `OffthreadVideo` をリージョンのソースでレンダリングし、解決した rect に配置、`startFrom = secToFrames(editedToSource(intersectionStart) − slotOffset)`、**ミュート**（音声は別途処理）。1 セグメントのテンプレートでは、固定リージョンで `segmentMap` をイテレートするだけになる。
- **`AudioTrackLayer`。** 選択された 1 つのソース音声を再生する。`audioTrack === "audio"` の場合、`segmentMap` エントリごとに外部ファイルの `<Audio>` をレンダリングし、`startFrom = … − audioOffsetSec`。`"main"`/`"sub"` の場合も、該当ソースの埋め込み音声を独立した音声レイヤーとしてレンダリングする。
- **`CuerexVideo` z-order：** CompositionLayer → InsertImage → InsertClip → Telop → SegmentTitle → AudioTrack → Bgm → Se。（Telop はすべての動画の上に重なる。）
- `timeline.ts`（`segmentMap`、`editedToSource`、`editedDurationInFrames`）と `Root.tsx` の尺は**変更なし** — マスタークロックは引き続き `main`。

## 8. 音声とクロックの整合性

- **外部音声は置き換え**（確定した決定）：動画はミュート、`<Audio>` が再生される。
- 音声は `cutData` によって動画とまったく同様に時間変換されるため、カットされた区間は音声でも除去される — ずれなし。
- **文字起こし/カットは `audioTrack` のファイルに対して実行**し、時刻は `transcript`/`cutData` に書き込む前にマスタークロックへ `+ <slot>OffsetSec` でシフトされる。オフセット 0（同録）が一般的なケースなので、その場合はノーオペレーション。オフセットパスが正しく維持されるよう文書化。

## 9. 編集モードの渡し方

3 つのエントリポイント、いずれも `project-config.json.editMode` に解決される：

1. `project-config.json` に永続化（init 時に設定）。
2. `/cuerex-init` のヒアリングで選択（`editmodes/*.json` を一覧表示）。
3. ランタイムオーバーライドフラグ、例：`/cuerex-init --mode compose`。

`/cuerex-init` のインテーク処理：共通/個別テンプレートの選択 → editMode の選択 → `compose` の場合は Composer テンプレート選択 → 必須/オプションのソースパス（各ファイルを `public/source/` にコピー、動画ソースのローテーションベイク） → 手動 `sync` オフセット（デフォルト 0） → `audioTrack`。

## 10. PiP とテロップ / セーフエリア

デフォルトの pip はローワーサード字幕帯を避ける：16:9 のデフォルトでは `bottomRight` が適切；9:16 では `topRight` が望ましい。リゾルバが `theme.safeArea` を読み取るため、pip のマージンはアクティブな共通テンプレートを尊重する。（フォーマットごとのデフォルト位置は Composer パラメータ/リゾルバに置く。）

## 11. `insertClip` と `sub` の違い

分離を維持：`sub` は Composer テンプレートが利用できるタイムライン同期された**プライマリソース**；`insertClip` は**生成された B-ロール**で特定の時点に挿入。

## 12. レンダリング出力

変更なし — `version_output.py` は `compositionData.ts` を他の `src/data/*.ts` とともにスナップショットするため、Composer/editor の各イテレーションは独自の `out/vN/` を持つ。

## 13. スコープ外

- 自動音声同期（`sync_cameras.py` の xcorr）— 手動オフセットのみ。
- 音声**ミキシング**（外部 + 埋め込み）— 置き換えのみ。
- コンポジションセグメント間のトランジション（`crossfade`/`slide`）。
- `cuerex-editor`（タイムコード付き自然言語パッチレイヤー）— 別機能。

## 14. リスクとエッジケース

- **main がサイレントの場合の同期**（例：純粋なスクリーンキャプチャ）：音声 xcorr に参照がない → 現状は手動オフセットが手段。init で文書化。
- **ソースの寸法/fps の違い**：`fit:cover` がサイズを処理；fps の違いは `OffthreadVideo` の時間マッピングで解決（マスタークロックは main の fps）。
- **iPhone のローテーション**：各動画ソースをインテーク時にローテーションベイクする（既知の落とし穴）。
- **`sub` なしで `editMode=compose`**：main フルに縮退（スキルは pip を出力しない）。

## 15. 実装サーフェス

主要ファイル：`editmodes/{compose,solo}.json`、`skills/cuerex-compose/SKILL.md`、
`templates/remotion/src/data/compositionData.ts`、
`templates/remotion/src/cuerex/layers/CompositionLayer.tsx`、
`templates/remotion/src/cuerex/layers/AudioTrackLayer.tsx`。

変更サーフェス：`src/cuerex/config.ts`（ProjectConfig：`editMode`/`sources`/`sync`/`audioTrack`/
`composer`、旧 `modeParams` と `sourceVideo` の後方互換付き）、`src/CuerexVideo.tsx`、
`skills/cuerex-init`（マルチソース + Composer テンプレートインテーク）、
`skills/cuerex-transcribe` と `cuerex-cut`（選択された発話ソースで実行し、必要に応じてマスタークロックへシフト）、
`ARCHITECTURE.md`（ソースモデル、Composer 設定、compositionData コントラクト）。

> **注記（現在のレイアウト）：** ここで `src/config.ts` / `src/timeline.ts` / `src/layers/*` / `src/telop/*` として参照されているエンジンコードは現在 **`src/cuerex/`** 配下にある。`src/data/*` と `project-config.json` はプロジェクト固有のサーフェスとして残る。ARCHITECTURE.md を参照。
