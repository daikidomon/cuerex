> 🌐 Language: **日本語** | [English](./CLIP_TIMELINE_DESIGN.md)

# Cuerex クリップシーケンスタイムライン — 設計 (B)

ステータス: **設計段階**、未実装。スコープ: Cuerex のベースタイムラインを「単一ソース動画」から**クリップの順序付きシーケンス**へと汎化し、複数の動画を連結・並べ替え・トリム・差し替え・挿入できるようにする — すべてデータとして。これはベースタイムライン層であり、オーバーレイ/コンポーズ (PiP) との連携は言及するが**先送り**とする（ユーザーが本設計では対象外と判断）。

## 1. B を選ぶ理由（A でない理由）

「動画を結合する」方法は2つある:

- **A — ffmpeg でファイルを事前結合して取り込み時に1ファイルへ焼き込む。** 構造が失われる: 並べ替え / トリム / 差し替え / 挿入が後からできなくなり、変更のたびに再結合が発生する。データドリブンの思想を壊す。
- **B — ベースタイムライン自体をクリップ範囲の順序付きリスト（データ）とする。** これがまさに編集ソフトのタイムラインである。並べ替え / トリム / 差し替え / 挿入は純粋なデータ編集であり、再エンコード不要で `cuerex-editor` でパッチできる。

**B → A は自明**（タイムラインをレンダリングするか `ffmpeg concat` すれば1つの MP4 が得られる）。
**A → B は不可能**（焼き込み済みファイルは境界情報を失う）。つまり B は A よりも厳密に汎用的であり、A は「B の平坦化出力」に過ぎない — 別機能として実装する必要はない。

## 2. コアアイデア: `cutData` をクリップ対応にする

現在のベースタイムラインは「単一の `main` ファイル + `cutData` が保持する範囲」という構造である。汎化のポイントは1フィールドだけ: **各保持セグメントが、どのクリップから来るかを示す。**
クリップ **レジストリ** が `clipId → ファイル` を対応付ける。編集済みタイムラインは `cutData` セグメントの配列順の連結である — 今日と全く同じだが、セグメントが異なるファイルから来られるようになる。

これは現在のモデルを**包含**する: 単一ソースのプロジェクトはクリップが1つ (`clipId: "main"`) であり、既存プロジェクトへの変更は一切ない。

## 3. データコントラクト

### project-config.json — クリップレジストリ

```jsonc
{
  // ...existing fields...
  "clips": [
    { "id": "intro",  "src": "public/source/intro.mp4" },
    { "id": "demo",   "src": "public/source/demo.mp4" },
    { "id": "outro",  "src": "public/source/outro.mp4" }
  ]
}
```

- レジストリは **id → ファイル** の対応のみを持つ。順序/トリムはすべて `cutData` で管理する（クリップは複数セグメントに現れてもよいし、一度も現れなくてもよい）。
- **後方互換:** `clips` フィールドがない場合は `[{ id: "main", src: sources.main }]` を合成する（`sources.main` はレガシーの `sourceVideo` にもフォールバックする）。つまり単一ソース = `main` という名前の1クリップ。

### src/data/cutData.ts — クリップ参照セグメント

```ts
export interface KeepSegment {
  clipId: string;        // which clip (registry id); defaults to "main" if omitted
  sourceStart: number;   // seconds within that clip's file
  sourceEnd: number;
  speed?: number;        // playback rate, default 1
  transition?: { type: "crossfade" | "dipToBlack" | "dipToWhite"; duration: number };
  reason?: string;
}
export const cutData: KeepSegment[]; // edited timeline = concatenation, in order
```

- **後方互換:** `clipId` を持たない既存の `cutData` エントリは `clipId: "main"` として扱う。既存データはそのままレンダリングされる。
- **連結** = クリップ A のセグメント、次にクリップ B、次にクリップ C。
- **並べ替え / トリム / 差し替え / 挿入** = 配列の並べ替え / `sourceStart`/`sourceEnd` の変更 / `clipId` の差し替え / エントリのスプライス。
- **速度 / トランジション** = セグメントに `speed` を設定し、入ってくる側の
  セグメントに `transition` を設定する。

## 4. `timeline.ts` の汎化

`editedToSource` は、時間だけでなく *どのクリップか* も返さなければならない。各クリップは**独自の内部クロック**を持つ — クロスクリップ同期はない（オーバーレイではなく連結）のでオフセット計算は不要。

```ts
interface SegmentMap {
  seg: KeepSegment;      // carries clipId
  duration: number;
  editedStart: number;
  editedEnd: number;
}
export const segmentMap: SegmentMap[];           // built from cutData, in order
export const editedDurationSec: number;          // Σ durations (unchanged)

// edited second -> the clip + the second within that clip's file
export function editedToSource(t: number): { clipId: string; sec: number };

// (clip, clip-second) -> edited second, or null if that range was cut
export function sourceToEdited(clipId: string, t: number): number | null;

// secToFrames / framesToSec / editedDurationInFrames: unchanged
```

`editedToSource` が `{clipId, sec}` オブジェクトを返すのは唯一の破壊的な形状変更であり、呼び出し側（後述）はそれに合わせて更新する。

## 5. レンダラーの変更

- **CompositionLayer（ベーストラック）。** 既に `segmentMap` を反復処理している。ベース動画については、セグメントごとにレジストリからファイルを解決する: `clipSrc(m.seg.clipId)`、`editedToSource(a).sec` からトリム。（同期オフセットなし — 各クリップ独自のクロック。）
  クリップ間の解像度差は `objectFit: cover` で吸収し、fps 差は `OffthreadVideo` のコンポジション fps に対する時間マッピングで対処する。
- **AudioTrackLayer。** ベーストラック自身の音声（クリップシーケンスに解決される `audioTrack`）については、`segmentMap` エントリごとに各クリップの埋め込み音声を再生する（同様のセグメント反復、`clipSrc(m.seg.clipId)`）。外部の単一 `audio` トラックは変更なし（タイムラインにまたがる1ファイル）。
- **config.ts。** `ProjectConfig` に `clips` を追加し、正規化された `resolved.clips`（単一ソース用に合成）と `clipSrc(id)` リゾルバーを公開する。

## 6. パイプライン / スキルへの波及

ベースタイムラインは transcribe → cut で生成されるため、両者ともクリップ対応になる:

- **`/cuerex-init`。** N 個のクリップを取り込む（パスを順序付きで指定）; 各クリップの回転を焼き込む; `clips` レジストリを書き出す。単一クリップも引き続き可能（= ソロ）。
- **`/cuerex-transcribe`。** **各クリップ**を文字起こし（クリップローカル時間）し、すべてのトランスクリプトセグメントに `clipId` を付与する。`transcript.json` のセグメントに `clipId` フィールドが追加される（後方互換: なければ `"main"`）。
- **`/cuerex-cut`。** セグメントごとに `clipId` を付与して `cutData` を出力する。クロスクリップの順序はデフォルトでクリップレジストリの順序; LLM/ユーザーが並べ替え可能。
- **`/cuerex-subtitles` など。** 変更なし — **編集済み**時間でオーサリングするため、クリップを意識する必要がない。（`transcript_fixed.json` を消費し、時間は `sourceToEdited(clipId, t)` でマッピング済み。）

## 7. このアンロックで可能になる編集操作（すべてデータのみ）

| 操作 | 編集内容 |
|------|----------|
| 連結 | 別のクリップのセグメントを追加 |
| 並べ替え | `cutData` エントリの並べ替え |
| クリップのトリム | セグメントの `sourceStart`/`sourceEnd` を変更 |
| クリップの差し替え | セグメントの `clipId` を差し替え（+ レジストリに追加） |
| 挿入 | セグメントを他のセグメントの間にスプライス |
| 削除 | セグメントを削除 |

これらはすべて `cuerex-editor`（時間コード付き自然言語パッチ）が駆動するもので、再レンダリングのたびに新しい `out/vN` が生成される。

## 8. 後方互換性（必須要件）

- `clips` フィールドなし ⇒ `sources.main`/`sourceVideo` から `main` という1クリップ。
- `clipId` なしの `cutData` エントリ ⇒ `"main"`。
- `clipId` なしの `transcript.json` セグメント ⇒ `"main"`。
- 結果: すべての既存単一ソースプロジェクトは、編集ゼロで同一にレンダリングされる。

## 9. スコープ外（本設計）

- **クリップシーケンス上のオーバーレイ/コンポーズ**（サブ PiP、クリップ単位同期）— 先送り; `compositionData` の `main` スロットが「アクティブなベースクリップ」を解決することを注記。
- **クリップ単位の共通/個別テンプレートまたはフォーマット** — 現時点ではプロジェクトごとに1つのフォーマット/テンプレートセット。
- **クリップ間のギャップ/黒画面** — 連結のみ; タイムラインにギャップなし。

## 10. エッジケース

- **クリップ間の解像度/fps の混在** — `objectFit: cover` + コンポジション fps の時間マッピング; アスペクト比が大きく異なる場合はレターボックス/クロップが発生することをドキュメント化する。
- **クリップが0回使用される** — 問題なし（レジストリエントリが単に未使用）。
- **クリップが複数回使用される** — 問題なし（複数セグメント、同一 `clipId`）。
- **クリップ結合部での音声の連続性** — 各クリップはその範囲の音声を提供するため、ハードな結合でクリックノイズが生じることがある。`transition` は映像のつなぎを滑らかにするが、ソース音声はセグメント単位でカットされる。

## 11. 実装対象（後続作業用）

変更対象: `src/cuerex/config.ts`（`clips` + `clipSrc`/`resolved.clips`）、
`src/cuerex/timeline.ts`（クリップ対応の `segmentMap` / `editedToSource` / `sourceToEdited`）、
`src/data/cutData.ts`（`KeepSegment` の `clipId`）、`src/cuerex/layers/CompositionLayer.tsx`
& `src/cuerex/layers/AudioTrackLayer.tsx`（セグメントごとのクリップ解決）、
`scripts/transcribe.py`（クリップ単位 + `clipId` タグ）、`skills/cuerex-transcribe`、
`skills/cuerex-cut`、`skills/cuerex-init`（マルチクリップ取り込み）、
`ARCHITECTURE.md`（クリップレジストリ + クリップ対応の cutData/timeline）。

新規ファイルは厳密には不要（レジストリはコンフィグ、タイムラインは cutData）。
クリップは `{ id, src }` であり、それ以外はすべて既存のデータフローを再利用する。

> **注記（現在のレイアウト）:** ここで `src/config.ts` / `src/timeline.ts` / `src/layers/*` として参照されているエンジンコードは、現在 **`src/cuerex/`** 配下にある。ARCHITECTURE.md を参照。
