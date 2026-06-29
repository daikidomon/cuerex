> 🌐 Language: **日本語** | [English](./COMPOSE_DESIGN.md)

# Cuerex `compose` — 設計（フェーズ 1）

ステータス：**設計段階**、未実装。スコープ：`compose` 編集モードのみ。
スマートモード（`screencast`、`vlog`、`dualcam`）および自動音声同期は**スコープ外** — 後から同じ基盤に積み上げる。

## 1. 目的

`compose` は Cuerex のコアとなるマルチソース機能：**メイン動画**、オプションの**サブ動画**、オプションの**外部音声トラック**を渡し、編集モードを選ぶと、Cuerex がそれらを合成する。フェーズ 1 の `compose` は最もシンプルな、判断不要のコンポジット：

- **main** → フルフレーム
- **sub** → 常時ピクチャー・イン・ピクチャー（コーナー）
- **audio** → 外部トラックが動画に埋め込まれた音声を置き換え

これは後続のすべてのモードが再利用する基盤を確立する：マルチソースモデル、手動同期オフセット、汎用 `CompositionLayer`、独立した音声トラック、そして `editMode` 機構。`compose` がエンド・ツー・エンドでレンダリングできれば、新しいモードは「`compositionData` を生成する別の方法」にすぎない。

哲学（不変）：**AI はデータを提案し、人間がキュレーションする。** スキルはソースメディアを変更しない；すべての編集はデータであり、レンダリング時に合成される。

## 2. 3 つの独立した軸

`compose` は既存の 2 つの軸に、第 3 の独立した次元を加える：

| 軸 | 決定内容 | 設定箇所 |
|------|---------|--------|
| `format` | 寸法（16:9 / 9:16 / 1:1） | 既存 |
| `preset` | テーマ / キャプションのデフォルト | 既存 |
| **`editMode`** | **ソース構成とコンポジット方法** | **新規** |

`editMode` は編集時に渡される（§9 参照）。`compose` は 1 つのモード；`solo`（main のみ、現在の動作）は後方互換のデフォルト。

## 3. ソースモデル（`project-config.json`）

単一の `sourceVideo` フィールドが、3 スロットの `sources` オブジェクトに汎化される。

```jsonc
{
  // ...existing projectName / format / fps / language / whisperModel / etc...
  "editMode": "compose",                  // "solo" | "compose" (Phase 1)
  "sources": {
    "main":  "public/source/main.mp4",    // 動画1 — required
    "sub":   "public/source/sub.mp4",     // 動画2 — optional (compose only)
    "audio": "public/source/narration.wav"// 音声 — optional external track
  },
  "sync":  { "subOffsetSec": 0, "audioOffsetSec": 0 }, // align to main clock
  "audioTrack": "audio",                  // "audio" | "main" | "sub"
  "modeParams": { "pip": { "position": "bottomRight", "widthPct": 0.28 } }
}
```

- **マスタークロック = `main`。** すべての `cutData`/`compositionData` のソース時刻は**main の秒数**で表される。スロットのファイル時刻 = `masterTime − sync.<slot>OffsetSec`（つまり `subFileTime = master − subOffsetSec`）。main のオフセットは暗黙的に 0。
- **`audioTrack`** は再生する音声を選択する。`"audio"` → 外部ファイルが再生され、すべての動画はミュートされる。`"main"`/`"sub"` → そのソースの埋め込み音声が再生され、他はミュート、外部ファイルは不要。
- **`modeParams`** はモードのデフォルトをオーバーライドする（`preset`/`theme` と同様にマージ）。

### 後方互換性（必須要件）

- `sourceVideo` はあるが `sources` がない旧設定 → `sources.main = sourceVideo`、`editMode = "solo"`、`audioTrack = "main"` として扱う。
- `compositionData` ファイルがない → `CompositionLayer` はタイムライン全体で `main` をフルレンダリングする（= 現在の `BaseVideoLayer` の動作）。既存プロジェクトはそのままレンダリングされる。

## 4. 統一コンポジションコントラクト

すべてのモードは「いつ、どのソースを、どのボックスに」に集約される。1 つのデータファイルがすべてを表現し、`compose` フェーズ 1 は単純な単一セグメントを使う。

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

`compose` フェーズ 1 の出力（1 つの全尺セグメント）：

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
| `pip` | `modeParams.pip.position` + `widthPct` から算出。デフォルト 3% マージン付き；高さは `widthPct × frameAspect ÷ sourceAspect`（または固定ボックスへの `fit:cover`）|

アスペクト比の不一致（例：9:16 の pip ボックスに 16:9 の sub）は `fit:cover`（クロップ）で吸収される — 顔出し/人物に自然。`rect` を使えばパワーユーザーが任意に配置できる。

## 5. `editMode` レジストリ（公式、バンドル）

モードは `editmodes/*.json` に置かれる（プリセットと同じ「公式のみ」モデル）。モードは必要なソース、デフォルトの音声ルーティング、`compositionData` を生成するスキル、デフォルトパラメータを宣言する。

```jsonc
// editmodes/compose.json
{ "id": "compose", "label": "2画面合成（メイン＋サブ＋音声）",
  "requires": ["main"], "optional": ["sub", "audio"],
  "audioTrack": "audio",
  "decisionSkill": "cuerex-compose",
  "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } } }
```
```jsonc
// editmodes/solo.json
{ "id": "solo", "label": "1カメラ（トーク）",
  "requires": ["main"], "optional": [], "audioTrack": "main",
  "decisionSkill": null, "params": {} }
```

## 6. `/cuerex-compose` スキル

フェーズ 1 では単純（AI 判断なし）：`editedDuration`（`cutData` を介した `timeline.ts` から）を読み取り、`modeParams.pip` を使って main フル + sub pip の 1 つの `compositionData` セグメントを出力する。`sources.sub` が存在しない場合は main フルのみを出力する（solo 相当に縮退）。`/cuerex-cut` の後に実行。

> 後続のモードでは、このスキルの本体を実際のファーストドラフトジェネレータに置き換える（screencast：アクティビティ + VAD；vlog：ナレーション駆動の A/B）。スキルが書き出すコントラクト（`compositionData.ts`）は変わらない。

## 7. Remotion の変更（ローカル）

- **`BaseVideoLayer` → `CompositionLayer`。** `compositionData` を読み込む。アルゴリズム：各コンポジションセグメントで各リージョンを処理し、セグメントの編集済み区間を `segmentMap`（カット）エントリと交差させる；各交差部分で `OffthreadVideo` をリージョンのソースでレンダリングし、解決した rect に配置、`startFrom = secToFrames(editedToSource(intersectionStart) − slotOffset)`、**ミュート**（音声は別途処理）。フェーズ 1 = セグメント 1 つなので、固定リージョンで `segmentMap` をイテレートするのと同じ。
- **新規 `AudioTrackLayer`。** `audioTrack === "audio"` の場合、`segmentMap` エントリごとに外部ファイルの `<Audio>` をレンダリング、`startFrom = … − audioOffsetSec`。`"main"`/`"sub"` の場合、そのソースの `OffthreadVideo` は**ミュートしない**代わりに、独立した音声レイヤーは使用しない。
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

`/cuerex-init` のインテーク処理に追加：editMode の選択 → 必須/オプションのソースパス（各ファイルを `public/source/` にコピー、動画ソースのローテーションベイク） → 手動 `sync` オフセット（デフォルト 0） → `audioTrack`。フォーマット/プリセットのヒアリングは変更なし。

## 10. PiP とテロップ / セーフエリア

デフォルトの pip はローワーサード字幕帯を避ける：16:9 のデフォルトでは `bottomRight` が適切；9:16 では `topRight` が望ましい。リゾルバが `theme.safeArea` を読み取るため、pip のマージンはアクティブなプリセットを尊重する。（フォーマットごとのデフォルト位置はモードパラメータ/リゾルバに置く。）

## 11. `insertClip` と `sub` の違い

分離を維持：`sub` はタイムライン同期された**プライマリソース**（常時 pip）；`insertClip` は**生成された B-ロール**で特定の時点に挿入。フェーズ 1 では統合しない。

## 12. レンダリング出力

変更なし — `version_output.py` は `compositionData.ts` を他の `src/data/*.ts` とともにスナップショットするため、compose/editor の各イテレーションは独自の `out/vN/` を持つ。

## 13. スコープ外（フェーズ 1）

- スマートな `compositionData` 生成（screencast のアクティビティ切り替え、vlog の A/B）。
- 自動音声同期（`sync_cameras.py` の xcorr）— 手動オフセットのみ。
- 音声**ミキシング**（外部 + 埋め込み）— 置き換えのみ。
- コンポジションセグメント間のトランジション（`crossfade`/`slide`）。
- `cuerex-editor`（タイムコード付き自然言語パッチレイヤー）— 別機能。

## 14. リスクとエッジケース

- **main がサイレントの場合の同期**（例：純粋なスクリーンキャプチャ）：音声 xcorr に参照がない → 手動オフセットがフェーズ 1 の唯一の手段。init で文書化。
- **ソースの寸法/fps の違い**：`fit:cover` がサイズを処理；fps の違いは `OffthreadVideo` の時間マッピングで解決（マスタークロックは main の fps）。
- **iPhone のローテーション**：各動画ソースをインテーク時にローテーションベイクする（既知の落とし穴）。
- **`sub` なしで `editMode=compose`**：main フルに縮退（スキルは pip を出力しない）。

## 15. 実装サーフェス（後続作業用）

新規：`editmodes/{compose,solo}.json`、`skills/cuerex-compose/SKILL.md`、
`templates/remotion/src/data/compositionData.ts`、
`templates/remotion/src/cuerex/layers/CompositionLayer.tsx`、
`templates/remotion/src/cuerex/layers/AudioTrackLayer.tsx`。

変更：`src/cuerex/config.ts`（ProjectConfig：`editMode`/`sources`/`sync`/`audioTrack`/
`modeParams`、`sourceVideo` 後方互換付き）、`src/CuerexVideo.tsx`（BaseVideoLayer → CompositionLayer の交換、AudioTrackLayer の追加）、`src/cuerex/layers/BaseVideoLayer.tsx` の削除/置き換え、`skills/cuerex-init`（マルチソース + モードインテーク）、`skills/cuerex-transcribe` と `cuerex-cut`（`audioTrack` で実行し、マスタークロックにシフト）、`ARCHITECTURE.md`（ソースモデル、editMode、compositionData コントラクト）。

> **注記（現在のレイアウト）：** ここで `src/config.ts` / `src/timeline.ts` / `src/layers/*` / `src/telop/*` として参照されているエンジンコードは現在 **`src/cuerex/`** 配下にある。`src/data/*` と `project-config.json` はプロジェクト固有のサーフェスとして残る。ARCHITECTURE.md を参照。
