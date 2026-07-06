> 🌐 Language: **日本語** | [English](./ARCHITECTURE.md)

# Cuerex — アーキテクチャ & データコントラクト

Cuerex は、ロー素材のトーキングヘッド動画を 8 つのチェーンスキルを通じて完成 MP4 に
変換する Claude Code プラグインです。プロダクトのコントラクトは、Remotion プロジェクト
が読み込む TypeScript データファイルのセットです。スキルはデータを生成し、Remotion
コンポジションがそれを消費します。**スキルはソース動画を決して変更しません** —
カット・telop・画像・SE はすべてデータとして表現され、レンダリング時に合成されるため、
各ステップはやり直し可能です。

## 8 つのスキル（実行順）

| # | スキル | スラッシュコマンド | 出力 |
|---|-------|-------|--------|
| 1 | Init | `/cuerex-init` | Remotion プロジェクト + `project-config.json` |
| 2 | Transcribe | `/cuerex-transcribe` | `transcript.json`（ローカル Whisper large-v3） |
| 3 | Transcript fix | `/cuerex-transcript-fix` | `transcript_fixed.json` + `typo_dict.json` を更新 |
| 4 | Cut | `/cuerex-cut` | `src/data/cutData.ts`（VAD + LLM） |
| 5 | Subtitles | `/cuerex-subtitles` | `src/data/telopData.ts`（+ `segmentTitleData.ts`） |
| 6 | Image gen | `/cuerex-image-gen` | `src/data/insertImageData.ts` + `public/images/*`（Gemini） |
| 6b | Clip gen（オプション） | `/cuerex-clip-gen` | `src/data/insertClipData.ts` + `public/clips/*`（HyperFrames） |
| 7 | SE | `/cuerex-se` | `src/data/seData.ts` |
| 8 | Render | `/cuerex-render` | `npm run dev`（Studio）/ `npx remotion render` → MP4 |

> Clip gen はオプションのレンダラー非依存アドオンです: HeyGen **HyperFrames** は
> プレーン HTML を MP4 モーションクリップに変換し、Remotion が静止画像と同様に合成します。
> モーションに価値がある場面でのみ使用してください。それ以外は `/cuerex-image-gen`
> （静止画）で十分です。

## Remotion プロジェクトレイアウト（Init が `templates/remotion/` から生成）

```
<project>/
  package.json
  remotion.config.ts
  tsconfig.json
  project-config.json
  typo_dict.json                  # asset, grows over time
  transcript.json                 # from transcribe
  transcript_fixed.json           # from transcript-fix
  transcript_corrections.json     # correction history (feeds typo_dict)
  .cuerex/
    edit-requests.json            # human/AI review notes, not rendered directly
    edit-ops.json                 # validated pending operations, dry-run/apply input
  clipgen/                        # HyperFrames project (HTML compositions), optional
  out/                            # versioned renders (created by render skill)
    v1/
      final_v1.mp4                # the exported video
      data/*.ts                   # snapshot of data files at render time
      project-config.json         # + transcript_fixed.json snapshot
      manifest.json               # version, timestamp, snapshotted files
    v2/ ...
  public/
    source/input.mp4
    images/                       # Gemini output
    clips/                        # HyperFrames MP4 output, optional
    se/                           # SE library (*.mp3/wav)
    bgm/
  src/
    index.ts                      # registerRoot
    Root.tsx                      # <Composition Cuerex> + <Composition ThumbnailCard>
    CuerexVideo.tsx               # thin layer-composite entrypoint
    ThumbnailCard.tsx             # still title/thumbnail card (remotion still)
    cuerex/                       # shared Cuerex Remotion runtime
      config.ts                   # loads project-config.json, format/source/editMode/clips
      timeline.ts                 # source-time <-> edited-time mapping (uses cutData)
      layers/
        CompositionLayer.tsx      # main/sub composited per compositionData (video, muted)
        InsertImageLayer.tsx
        InsertClipLayer.tsx
        TelopLayer.tsx
        SegmentTitleLayer.tsx
        EffectLayer.tsx           # VideoEffects: effectData applied to the footage stack
        AudioTrackLayer.tsx       # the chosen audioTrack (main/sub/external)
        BgmLayer.tsx
        SeLayer.tsx
      telop/
        templates.tsx             # 28 telop styles (rendering implementation)
        registry.json             # telop discovery metadata (use cases, labels, SE hints)
        registry.ts               # typed access to registry.json
        animations.ts             # 19 animations (interpolation helpers)
        fonts.ts                  # genre font stacks (gothic/maru/mincho/handwriting)
      effects/
        effects.tsx               # 15 video effects (registry)
    data/
      cutData.ts
      compositionData.ts          # which source in which box, over time (editMode)
      telopData.ts
      segmentTitleData.ts
      insertImageData.ts
      insertClipData.ts
      seData.ts
      bgmData.ts
      effectData.ts               # video effects on the footage stack (VideoEffects)
      thumbnailData.ts            # ThumbnailCard content (title/subtitle/bg/accent)
```

`src/cuerex/` は Cuerex が管理するランタイムコードです。`src/data/` と
`project-config.json` がスキルによって書き換えられるプロジェクト固有のサーフェスです。

## 分離原則: 汎用エンジン vs プロジェクトサーフェス

Cuerex は**再利用可能な機能**と**プロジェクトコンテンツ**の間に明確な境界線を引きます。

- **エンジン（`src/cuerex/`）** — データによって完全に駆動される汎用機能:
  `config.ts`、`timeline.ts`、`layers/*`、`telop/*`、および `contracts.ts` の
  データ**コントラクト**。プラグインテンプレートに存在し、すべてのプロジェクトにコピーされます。
- **プロジェクトサーフェス** — `src/data/*`（値）と `project-config.json`。スキルが
  書き換えるファイルのみ。メディア（クリップ・音声・画像）は各プロジェクトの `public/`
  に置かれ、**プラグインリポジトリにはコミットされません**。

境界を実質的なものにする 2 つのルール:

1. **機能 vs コンテンツ。** すべてのプロジェクトが必要とし、データで制御される場合は
   *機能* → エンジン。特定の動画やブランドに固有の場合は *コンテンツ* → プロジェクトの
   `src/data/`（またはメディアは `public/`）。コードはコンテンツを隠すことがあります
   （例: 手書き SVG マスコットはコンテンツ）— TS/TSX で書かれていることは汎用性を
   意味しません。特定部分をデータに移すことで機能に昇格させて汎用化します
   （例: `ThumbnailCard` は `character` 画像パスを受け取り、プロジェクトが画像を供給する）。
2. **一方向の依存関係。** コントラクトは `engine → data` の方向に流れます（データは
   `src/cuerex/contracts.ts` から型をインポートする）。エンジンはデータの*値*
   （例: `telopData`）をインポートしますが、`src/data/` から**型**をインポートすることは
   **ありません**。`project-config.json` は `config.ts`（単一の注入ポイント）でのみ読み込まれます。

**プラグインをコミットする前に** `python scripts/check_boundary.py` を実行し、
（a）エンジンが `src/data/` から型をインポートしていないこと、（b）メディアがトラックされていないこと
（`git ls-files`）、（c）テンプレートの `src/data/*` と `project-config.json` が
まだ汎用プレースホルダーであることを確認してください。

## フォーマットプリセット（`src/cuerex/config.ts`）

`project-config.json.format` は `"16:9" | "9:16" | "1:1"` のいずれかです。

| format | width | height | label |
|--------|-------|--------|-------|
| 16:9 | 1920 | 1080 | YouTube (横) |
| 9:16 | 1080 | 1920 | Shorts/Reels (縦) |
| 1:1  | 1080 | 1080 | Instagram (正方形) |

fps デフォルトは 30。telop フォントサイズと画像アスペクト比はフォーマットから導出されます。

## 共通テンプレート / 個別テンプレート（`presets/`、プラグインに同梱）

Cuerex の Remotion ランタイムは 1 つですが、プロジェクトの既定値は 2 層に分かれます。

- **共通テンプレート**（`presets/common/*.json`）はプラットフォーム/レイアウトの規則です。
  `format`、`fps`、セーフエリア、テロップのフォント倍率、幅、表示位置を持ちます。
  例: `youtube-shorts`、`tiktok-vertical`、`instagram-reels`、`youtube-landscape`。
- **個別テンプレート**（`presets/styles/*.json`）はコンテンツ別の見た目規則です。
  テロップ色/テンプレート、アニメーション、セグメント見出し、pacing を持ちます。
  例: `variety-skit`、`explainer`、`business-talk`。

新規プロジェクトは `project-config.json` に `commonTemplate` と `styleTemplate` を記録します。
マージ済みの `theme` もプロジェクトに保存するため、Remotion テンプレートは自己完結します。
旧来の結合済みプリセット（`presets/*.json`）は `preset` フィールドで引き続き利用できます。

マージ順は、ランタイム既定値 → 共通テンプレート → 個別テンプレート → 明示的な
プロジェクト/ユーザー上書きです。共通テンプレートはプラットフォーム安全性
（`safeArea`、`telopY`、`telopMaxWidthPct`）を持ち、個別テンプレートは見た目を持ちます。

`src/cuerex/config.ts` は `theme` を `DEFAULT_THEME` に折り込むため、テンプレート/テーマなしの
プロジェクトは以前と同様にレンダリングされます。`TelopLayer` はまず `telopY` を読み、
なければ `telopPosition` + `safeArea` にフォールバックします。`SegmentTitleLayer` は
`safeArea.top` を読み込み、`baseFontSize` には `telopFontScale` が含まれます。
`theme.telopDefault*` と `pacing.maxTelopChars` は `/cuerex-subtitles` スキルを誘導します。
スキーマは `presets/README.md` を参照してください。

## データファイルコントラクト（TypeScript）

以下に示すインターフェースは **`src/cuerex/contracts.ts` の正規定義**です。各
`src/data/*` ファイルはそこから型をインポートし、値のみをエクスポートします。
ここに示すスニペットは例示目的です。

### project-config.json
```jsonc
{
  "projectName": "string",
  "format": "16:9",
  "fps": 30,
  "language": "ja",
  "whisperModel": "large-v3",
  "speakerDiarization": false,  // true => AssemblyAI path

  // Source model + edit mode (see ## Edit modes). Legacy `sourceVideo` is still
  // accepted and maps to sources.main with editMode "solo".
  "editMode": "compose",         // "solo" | "compose"
  "sources": {
    "main":  "public/source/main.mp4",      // 動画1 (required)
    "sub":   "public/source/sub.mp4",       // 動画2 (compose; optional)
    "audio": "public/source/narration.wav"  // 音声 (optional external track)
  },
  "sync":  { "subOffsetSec": 0, "audioOffsetSec": 0 }, // align to main clock
  "audioTrack": "sub",           // "audio" | "main" | "sub" (which audio plays)
  "composer": {
    "template": "fixed-pip",      // fixed-pip | dualcam-basic | screencast | vlog | interview
    "params": { "pip": { "position": "bottomRight", "widthPct": 0.28 } }
  },
  // Legacy alias still accepted:
  // "modeParams": { "pip": { "position": "bottomRight", "widthPct": 0.28 } },

  // Base-timeline clip registry (id -> file). Lets the base track be an ordered
  // sequence of clips (concatenation). Omitted => one clip "main" from
  // sources.main. A clip may be an "image" (a static card, e.g. a thumbnail).
  // See ## Clip sequence.
  "clips": [
    { "id": "thumb", "src": "public/source/thumbnail.png", "type": "image", "durationSec": 2.5 },
    { "id": "001", "src": "public/source/001.mp4" },           // type defaults to "video"
    { "id": "002", "src": "public/source/002.mp4" }
  ],

  // Optional, injected by chosen common/style templates. Omitted =>
  // src/cuerex/config.ts DEFAULT_THEME applies, so older projects still render.
  "commonTemplate": "youtube-shorts",
  "styleTemplate": "variety-skit",
  "preset": "era-skit-shorts",              // legacy combined-preset id, optional
  "theme": {
    "telopDefaultTemplate": "varietyWhite",  // TelopTemplate
    "telopDefaultAnimation": "fadeOnly",     // TelopAnimation
    "telopFontScale": 0.92,                  // multiplier on baseFontSize
    "telopPosition": "center",               // "center" | "lowerThird"
    "telopY": 0.58,                          // absolute caption center Y
    "telopMaxWidthPct": 0.9,                 // max caption width
    "safeArea": { "top": 0.12, "bottom": 0.18 }, // fraction of height kept clear
    "segmentHeader": { "style": "eraYellow" } // "bar"|"chip"|"pill"|"terminal"|"eraYellow"
  },
  "pacing": { "maxTelopChars": 14 }          // subtitles-skill hint
}
```

### transcript.json / transcript_fixed.json
```ts
interface TranscriptWord { word: string; start: number; end: number }
interface TranscriptSegment {
  id: number; start: number; end: number; text: string;
  words?: TranscriptWord[];
}
interface Transcript {
  language: string; duration: number; segments: TranscriptSegment[];
}
```
すべての時間は**ソース動画の秒数**です。

### typo_dict.json
```jsonc
{ "クロードコード": "ClaudeCode", "ヘイジェン": "Heygen" }  // wrong -> right
```

### transcript_corrections.json
```ts
interface Correction { from: string; to: string; reason: string; source: "dict" | "llm"; at: string /* ISO */ }
type CorrectionLog = Correction[]
```

### .cuerex/edit-requests.json と .cuerex/edit-ops.json

Cuerex は `cuerex-editor` による反復的な改善ループをサポートします:

```text
cuerex skill/Claude instruction
  -> project data changes
  -> cuerex-editor review/manual fix
  -> timestamped AI instructions
  -> cuerex converts them to edit ops
  -> dry-run/apply
  -> review again
```

3 つのレイヤーを分離して保持します:

1. **Edit request** — 人間が読めるレビュー・指示メモ。レンダリングされず、不正確でも
   構いません。
2. **Edit op** — 小さく検証済みのマシン操作。OSS Cuerex と有料 `cuerex-editor`
   の間の共有コントラクトです。
3. **Project data** — 最終的なレンダリングソース（`src/data/telopData.json`、
   `src/data/seData.ts`、`src/data/bgmData.ts` など）。

`edit-requests.json` は `cuerex-editor` または手動で作成されるキューです:

```ts
export type EditTarget =
  | "telop"
  | "segmentTitle"
  | "se"
  | "bgm"
  | "insertImage"
  | "insertClip"
  | "composition"
  | "effect"
  | "wholeScene";

export interface EditRequest {
  id: string;
  time: number;              // edited-timeline seconds
  target: EditTarget;
  targetId?: string;         // when the note points to an existing item
  status: "open" | "planned" | "applied" | "rejected";
  instructions: string[];
  createdAt: string;         // ISO timestamp
}
```

`edit-ops.json` は Cuerex/Claude がリクエストから生成するか、上級ユーザーが直接記述します。
レンダリングには直接使用されず、ドライラン・検証後に `src/data/*` に適用されます。

```ts
export type EditOp =
  | { id: string; type: "update_telop"; targetId: string; patch: Partial<Telop>; reason?: string }
  | { id: string; type: "add_se"; at: number; src: string; volume?: number; reason?: string }
  | { id: string; type: "update_se"; targetId: string; patch: Partial<Se>; reason?: string }
  | { id: string; type: "delete_se"; targetId: string; reason?: string }
  | { id: string; type: "add_bgm"; src: string; volume: number; start: number; reason?: string }
  | { id: string; type: "update_bgm"; index: number; patch: Partial<Bgm>; reason?: string }
  | { id: string; type: "delete_bgm"; index: number; reason?: string }
  | { id: string; type: "add_insert_image"; item: InsertImage; reason?: string }
  | { id: string; type: "update_insert_image"; targetId: string; patch: Partial<InsertImage>; reason?: string }
  | { id: string; type: "delete_insert_image"; targetId: string; reason?: string }
  | { id: string; type: "add_insert_clip"; item: InsertClip; reason?: string }
  | { id: string; type: "update_insert_clip"; targetId: string; patch: Partial<InsertClip>; reason?: string }
  | { id: string; type: "delete_insert_clip"; targetId: string; reason?: string }
  | { id: string; type: "update_composition"; targetId: string; patch: Partial<CompositionSegment>; reason?: string };
```

必須の動作:

- **適用前にドライランは必須です。** `cuerex edit-ops dry-run` はターゲット ID、
  編集タイムラインの範囲、列挙値、音量範囲、アセットパスを検証し、ファイルを書き込まずに
  セマンティック差分を報告しなければなりません。
- **適用は決定論的です。** `cuerex edit-ops apply` は同じ検証が通過した後、影響を受ける
  `src/data/*` ファイルのみを書き込みます。
- **レンダリングはプロジェクトデータを使用し、ops は使用しません。** 最終 MP4 は更新された
  プロジェクトデータから生成されます。Edit ops は計画・履歴であり、レンダーレイヤーでは
  ありません。

フェーズ 3 の実装は意図的に狭い範囲に限定されています:

```bash
python scripts/edit_ops.py dry-run .cuerex/edit-ops.json --project .
python scripts/edit_ops.py apply .cuerex/edit-ops.json --project .
```

現在サポートされている操作:

- `update_telop`: ドライランと適用。`src/data/telopData.json` の読み書き、パッチの検証、
  セマンティック差分の出力。
- `add_se`: ドライランのみ。タイムスタンプ、音量、音声拡張子、`src/data/seData.ts`
  の存在、および参照アセットが `public/` 配下に存在することを検証します。`apply` は
  この op タイプを拒否し、何も書き込みません。

`dry-run` はファイルを書き込みません。`apply` は同じ検証が通過した後、
`src/data/telopData.json` のみを書き込みます。テロップ以外の apply は、対応する
データファイルがアドホックな TypeScript テキストではなく構造化データとして安全に
書き換えられるようになるまでブロックされます。

### src/data/cutData.ts
保持するセグメント。編集済みタイムライン = 配列順に連結されたセグメント。`clipId` は
どのクリップ（project-config の `clips` から）かを指定し、単一ソースのプロジェクトでは
省略します（デフォルト `"main"`）。時間はクリップローカルのソース秒数です。異なるクリップの
セグメントを連結すると、マルチクリップのタイムラインになります（## Clip sequence 参照）。
任意の `speed` はそのセグメントの再生速度、任意の `transition` はそのセグメントへ入る
カット点のつなぎ方を表します。
```ts
export type TransitionType = "crossfade" | "dipToBlack" | "dipToWhite";
export interface Transition { type: TransitionType; duration: number }
export interface KeepSegment {
  clipId?: string; sourceStart: number; sourceEnd: number; reason?: string;
  speed?: number; transition?: Transition;
}
export const cutData: KeepSegment[];
```

### src/data/compositionData.ts
どのソースがどのボックスにいつ表示されるか（編集モードによって設定）。時間は
**編集済みタイムライン秒数**です。空の場合 → タイムライン全体で `main` をフル表示
（レガシーの単一ソース動作）。## Edit modes 参照。
```ts
export type Slot = "main" | "sub";
export type Box = "full" | "pip" | "leftHalf" | "rightHalf";
export interface Region {
  source: Slot; box: Box;
  rect?: { xPct: number; yPct: number; wPct: number; hPct: number }; // 0..1 override
  fit?: "cover" | "contain"; radiusPx?: number; borderPx?: number;
}
export interface CompositionSegment { id: string; start: number; end: number; regions: Region[] }
export const compositionData: CompositionSegment[];
```

### src/data/telopData.json（+ thin telopData.ts）
時間は**編集済みタイムライン秒数**です。telop 配列は `src/data/telopData.json`
（信頼できる唯一のソース）に存在し、`src/data/telopData.ts` は JSON をインポートして
型付きで再エクスポートするシンモジュールです。これにより Remotion コンポジションと
GUI エディタ（cuerex-editor、Zod 検証済み）が TS シリアライゼーションなしに同一ファイルを
編集できます。`/cuerex-subtitles` が `.json` を書き込みます。ファットな `telopData.ts`
を持つ古いプロジェクトは、最初に開いたときに `.json` + シン `.ts` に移行されます。
```ts
export type TelopTemplate =
  | "whiteBlue" | "whiteBlueV2"          // main
  | "red" | "orangeGradient"             // emphasis
  | "blackOnWhite" | "cruelNavy" | "purpleGradient"; // negative
export type TelopAnimation =
  | "none" | "slideIn" | "fadeOnly" | "slideFromLeft"
  | "fadeBlurFromBottom" | "slideLeftFadeBlur"
  | "fadeFromRight" | "fadeFromLeft" | "charByChar";
export interface Telop {
  id: string; start: number; end: number; text: string;
  template: TelopTemplate; animation: TelopAnimation;
}
export const telopData: Telop[];
```

### src/data/segmentTitleData.ts
```ts
export interface SegmentTitle { id: string; start: number; end: number; text: string }
export const segmentTitleData: SegmentTitle[];
```

### src/data/insertImageData.ts
```ts
export interface InsertImage {
  id: string; start: number; end: number; src: string; // public/images/...
  widthPct: number;        // 0..1 of composition width
  position: "center" | "top" | "bottom" | "topRight" | "bottomRight";
  animation?: TelopAnimation;
}
export const insertImageData: InsertImage[];
```

### src/data/insertClipData.ts
HTML 生成のモーションクリップ（HyperFrames）。時間は**編集済みタイムライン秒数**です。
```ts
export interface InsertClip {
  id: string; start: number; end: number; src: string; // public/clips/...
  widthPct: number;        // 0..1 of composition width; ignored when fullscreen
  position: "center" | "top" | "bottom" | "topRight" | "bottomRight" | "fullscreen";
  animation?: TelopAnimation;
  muted?: boolean;         // default true
}
export const insertClipData: InsertClip[];
```

### src/data/seData.ts
```ts
export interface Se { id: string; at: number; src: string; volume?: number } // public/se/...
export const seData: Se[];
```

### src/data/bgmData.ts
```ts
export interface Bgm { src: string; volume: number; start: number } // public/bgm/...
export const bgmData: Bgm[];
```

## レイヤー Z オーダー（背面 → 前面）
1. CompositionLayer（`compositionData` に従って main/sub を合成、`cutData` で時間変換。**動画はミュート** — 音声は別トラック）
2. TransitionLayer（`KeepSegment.transition` によるカット点の crossfade / dip）
3. InsertImageLayer
4. InsertClipLayer（HyperFrames モーションクリップ、オプション）
   （1〜4 は **VideoEffects**（`EffectLayer.tsx`）でラップされ、`effectData` の
   ズーム/揺れ/色調/オーバーレイ系エフェクトが映像スタックにのみ適用される。
   テロップには掛からない）
5. TelopLayer
6. SegmentTitleLayer
7. AudioTrackLayer（選択された `audioTrack`: 外部 `audio` / `sub` / `main`、`cutData` で時間変換）
8. BgmLayer（音声）
9. SeLayer（音声、最前面）

## 編集モード（`editmodes/*.json`、プラグインに同梱）

共通/個別テンプレートとは独立して、**編集モード**は*ソース構造*と*ソースの合成方法*を
決定します。単一の `sourceVideo` は 3 つのスロット —
`main`（動画1）、`sub`（動画2）、`audio`（音声・ナレーション）— に一般化され、
`sync` オフセット（`fileTime = master − offset`）で**main**クロックに同期されます。
どの音声を再生するかは `audioTrack`（`audio`/`sub`/`main`）で決まり、動画はミュートされ
`AudioTrackLayer` が 1 トラックを再生します。`compose` は抽象的な複数ソース配置エンジン
である Composer を有効にします。Composer テンプレートはすべて同じ `compositionData` を
出力するため、レンダラーとエディタ改善レイヤーは共有されます。新しいテンプレートは新しい
初稿ジェネレータにすぎません。

| mode | sources | 概要 |
|------|---------|------|
| `solo` | main | 動画 1 本、フルフレーム、メイン音声（レガシーデフォルト） |
| `compose` | main (+sub +audio) | Composer Core。既定テンプレートは `fixed-pip` |

`/cuerex-init` は `editmodes/*.json` を一覧表示し、`editMode`/`sources`/`sync`/
`audioTrack`/`composer` を書き込みます。`/cuerex-compose` は `composer.template` から
`compositionData` を生成します。
`compositionData` がない場合 → `CompositionLayer` は `main` フルをレンダリング
（レガシー動作）するため、古いプロジェクトは変更なしにレンダリングされます。
`fixed-pip`、`dualcam-basic`、`screencast`、`vlog`、`interview` などのテンプレートがこれを再利用します。
`docs/COMPOSE_DESIGN.md` と `editmodes/README.md` を参照してください。

## クリップシーケンス（マルチクリップベースタイムライン）

編集モードとは直交する概念: **ベーストラックはクリップの順序付きシーケンスにできます**。
これにより、複数の動画の連結・並び替え・トリム・置換がすべてデータとして実現されます。
汎用化は 1 フィールドで完結: 各 `cutData` セグメントが `clipId`（project-config の `clips`
レジストリ）を指定し、編集済みタイムラインは配列順でセグメントを連結したものになります。
各クリップは**独自のクロック**を持ちます — クロスクリップの同期はありません（連結であり、
オーバーレイではありません）。

- **単一ソース = 1 クリップ**（`clipId: "main"` / 省略）→ クリップ導入前と同じ動作。完全な
  後方互換性。
- **連結** = クリップ A、B、C の `cutData` セグメントを順に並べる。
- **並び替え / トリム / 置換 / 挿入** = 配列を並び替え / `sourceStart` `sourceEnd` を変更
  / `clipId` を交換 / エントリを挿入。
- `CompositionLayer` の `main` スロットは `clipPathById(clipId)` でセグメントごとのアクティブ
  クリップを解決し、`AudioTrackLayer` は `audioTrack: "main"` 時に各セグメントのクリップ固有
  音声を再生します。

**画像クリップ（静止カード）。** `type: "image"`（+ `durationSec`）のクリップは
フルスクリーンの静止カードです — `CompositionLayer` は `<Img>` でレンダリングし、
`AudioTrackLayer` はそれに対して**無音**を出力します。**サムネイル / オープニングカード**は
`clips` の**先頭**に置いた画像クリップ + 先頭の `cutData` セグメント（`sourceEnd = durationSec`）
に過ぎません。カード PNG は `ThumbnailCard` コンポジション（`src/ThumbnailCard.tsx` +
`src/data/thumbnailData.ts`）から `npx remotion still ThumbnailCard public/source/thumbnail.png`
で生成されます。`/cuerex-thumbnail` を参照してください。先頭カードを追加すると編集済み
タイムラインが `durationSec` だけシフトします（telop/composition 時間を後ほど調整するか、
追加後に作成してください）。

`/cuerex-init` は N 個の順序付きソースファイルから `clips` レジストリを書き込み、
`/cuerex-transcribe` は各クリップを文字起こしして `clipId` でセグメントにタグ付けし、
`/cuerex-cut` はクリップ対応の `cutData` を書き込みます。`docs/CLIP_TIMELINE_DESIGN.md`
を参照してください。

## ヘルパースクリプト（`scripts/`、スキルが Bash 経由で呼び出す）
- `transcribe.py` — faster-whisper large-v3 → transcript.json（話者分離時は AssemblyAI にフォールバック）
- `fix_transcript.py` — typo_dict.json を適用し、transcript_fixed.json + 訂正ログを出力。LLM パスは Claude が担当
- `detect_vad.py` — Silero VAD → 発話・無音区間 JSON（カットスキル + Claude LLM が消費）
- `watch_video.py` — 素材動画 → ウォッチパック（タイムスタンプ付きキーフレーム + コンタクトシート
  グリッド + MANIFEST）。カット前に Claude が映像を確認できるようにする（`/cuerex-watch`）
- `generate_images.py` — Gemini API 画像生成（フォーマット基準のアスペクト比）
- `version_output.py` — 次の `out/vN/` スロットを確保し、データファイルをスナップショットし、
  ターゲット MP4 パスを出力（バージョン管理エクスポートにレンダースキルが使用）
- `requirements.txt` — Python 依存パッケージ

## 編集済みタイムラインマッピング（`src/cuerex/timeline.ts`）
`cutData` を受け取り、`sourceToEdited(clipId, t)` と `editedToSource(t)`
（`{ clipId, sec }` — アクティブなクリップ + クリップローカル秒数を返す）および
`editedDuration` を公開します。Telop・画像・SE・コンポジションの時間は編集済み時間で
作成されます。`CompositionLayer` と `AudioTrackLayer` は編集済みフレームをソースフレームに
マッピングし（ベーストラックはクリップごと、`sub` オーバーレイはその `sync` オフセットを
減算）、カット区間をスキップします。
