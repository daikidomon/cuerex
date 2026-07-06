> 🌐 Language: **日本語** | [English](./TELOP_EFFECT_CATALOG.md)

# テロップ・エフェクトカタログ

Cuerex に組み込みのテロップテンプレート(28種)・テロップアニメーション(19種)・
動画エフェクト(15種)の一覧。ID をそのまま `telopData.json` /
`effectData.ts` に指定して呼び出せます。

これらを組み合わせた**編集演出パターン(定番コンボのレシピ、39種)**は
`presets/patterns.json` に定義され、[EDIT_PATTERNS.ja.md](./EDIT_PATTERNS.ja.md)
(日米英欧の演出パターン大全)に解説があります。

サンプル動画は `python3 scripts/render_catalog.py` で生成でき、
`catalog/index.html` をブラウザで開くと「よく使うテンプレート集」として
全項目を動画で見比べられます。生成物は gitignore 済みです。
公開する場合は `catalog/` だけを R2 / Pages 等へアップロードします。

登録場所:

- テンプレート: `templates/remotion/src/cuerex/telop/templates.tsx`
- テンプレートメタ情報: `templates/remotion/src/cuerex/telop/registry.json`
  / `registry.ts`
- アニメーション: `templates/remotion/src/cuerex/telop/animations.ts`
- エフェクト: `templates/remotion/src/cuerex/effects/effects.tsx`
- フォントスタック: `templates/remotion/src/cuerex/telop/fonts.ts`
- 型(真実の源): `templates/remotion/src/cuerex/contracts.ts`

## テロップテンプレート

### ビジネス・解説系

信頼感・可読性優先。色数を抑え、動きは最小限が流儀。

| ID | 見た目 | フォント | 推奨アニメ |
|---|---|---|---|
| `bizNavyBand` | 紺帯+白文字+金のアクセントバー | ゴシック | `fadeOnly` |
| `bizWhiteBand` | 白帯+黒文字+紺アクセントバー | ゴシック | `slideFromLeft` |
| `markerYellow` | 黒文字+蛍光ペン風黄マーカー(解説の強調定番) | ゴシック | `wipeRight` |
| `bizBlackBand` | 半透明黒帯+白文字(フルテロップの定番) | ゴシック | `fadeOnly` |
| `whiteBlue` | 白文字+青フチ(従来メイン) | ゴシック | `fadeOnly` |
| `whiteBlueV2` | 青ボックス+白文字(従来メイン) | ゴシック | `fadeOnly` |
| `blackOnWhite` | 白座布団+黒文字 | ゴシック | `fadeOnly` |

### ニュース・報道系

| ID | 見た目 | フォント | 推奨アニメ |
|---|---|---|---|
| `newsLowerThird` | 青グラデ帯+黄トップライン(ローワーサード) | ゴシック | `slideFromLeft` / `wipeRight` |
| `breakingRed` | 赤帯+白文字(速報) | ゴシック | `zoomPunch` |

### エンタメ・バラエティ系

TV由来の感情カラーコード: 黄=ツッコミ、赤=怒り・強調、青=ネガ、暖色=ハッピー。

| ID | 見た目 | フォント | 推奨アニメ |
|---|---|---|---|
| `varietyYellow` | 黄文字+黒フチ(ツッコミの最頻出色) | ゴシック極太 | `popIn` |
| `varietyDouble` | 白文字+黒フチ+黄外フチ(袋文字・二重フチ) | ゴシック極太 | `popIn` |
| `popShadow` | 白文字+黒フチ+青ずらし影(ポップ立体) | ゴシック極太 | `dropIn` |
| `hammerCallout` | 黄色背景+黒太文字+黒枠(ピコハン説明札) | ゴシック極太 | `none` |
| `varietyWhite` | 白文字+黒フチ(従来) | ゴシック極太 | `popIn` |
| `varietyPink` | ピンク文字+白フチ(従来) | ゴシック極太 | `popIn` |
| `red` | 赤文字+白フチ(怒り・強ツッコミ) | ゴシック | `zoomPunch` |
| `orangeGradient` | オレンジグラデ(強調) | ゴシック | `zoomPunch` |
| `cruelNavy` | 紺座布団+淡青文字(ネガ・従来) | ゴシック | `fadeOnly` |
| `purpleGradient` | 紫グラデ(ネガ・従来) | ゴシック | `fadeOnly` |

### かっこいい系(Vlog・シネマ・ゲーム)

| ID | 見た目 | フォント | 推奨アニメ |
|---|---|---|---|
| `coolMincho` | 白明朝+字間広め(シネマVlogの定番) | 明朝 | `blurIn` |
| `cinemaSubtitle` | 細身小さめ+字間広め(映画字幕風) | 細ゴシック | `tracking` / `fadeOnly` |
| `neonCyan` | シアン発光(ゲーム・ナイト系) | ゴシック | `fadeOnly` |
| `glitchRGB` | 白文字+RGBずれ(デジタル・壊れ表現) | ゴシック | `shake` |
| `luxuryGold` | ゴールドグラデ明朝(高級感) | 明朝 | `blurIn` / `tracking` |

### かわいい系(美容・ペット・子供向け)

| ID | 見た目 | フォント | 推奨アニメ |
|---|---|---|---|
| `cuteMaruPink` | ピンク文字+白太フチ+淡ピンク外フチ(袋文字) | 丸ゴシック | `charBounce` / `popIn` |
| `cafeBrown` | クリーム座布団+茶文字(カフェ風) | 丸ゴシック | `popIn` |
| `cutePop` | 白文字+ピンク太フチ(ポップ) | 丸ゴシック | `popIn` / `pulse` |
| `handwriting` | 手書き風白文字(Klee) | 手書き | `fadeOnly` / `charByChar` |

## テロップアニメーション

| ID | 動き | 向いている場面 |
|---|---|---|
| `none` | カット出し(アニメなし) | テンポ優先・ビジネス/ニュース |
| `fadeOnly` | フェードイン/アウト | 落ち着いたナレーション全般 |
| `slideIn` | 下から上へスライド | 汎用 |
| `slideFromLeft` / `fadeFromLeft` | 左から登場 | 帯・場面転換 |
| `fadeFromRight` | 右から登場 | 場面転換 |
| `fadeBlurFromBottom` | 下から+ブラー | しっとりした強調 |
| `slideLeftFadeBlur` | 左から+ブラー | しっとりした転換 |
| `charByChar` | 1文字ずつフェード(タイプライター) | 語り・引用・ホラー |
| `popIn` | ポンッと弾んで登場(バウンス) | バラエティ・かわいい系の鉄板 |
| `dropIn` | 上から落ちて着地バウンド | ツッコミ・オチ |
| `zoomPunch` | 大→小の「ドン出し」 | 強調ワード・速報 |
| `shake` | プルプル震え続ける | 恐怖・怒り・寒さ |
| `rotateIn` | 回転しながら登場 | バラエティ |
| `blurIn` | ボケ→シャープ | シネマ・かっこいい系 |
| `wipeRight` | 左→右のマスク表示 | ニュース帯・マーカー |
| `tracking` | 字間が締まりながら登場 | シネマタイトル |
| `pulse` | ゆっくり脈打ち続ける | かわいい強調 |
| `charBounce` | 1文字ずつ跳ねて登場 | かわいい・キッズ |

`telopData.json` での指定例:

```json
{ "id": "t1", "start": 0.0, "end": 2.6, "text": "まさかの神展開!?",
  "template": "varietyDouble", "animation": "popIn" }
```

## 動画エフェクト

映像(フッテージ)側に掛けるエフェクト。`src/data/effectData.ts` に
編集後タイムライン秒で指定すると `VideoEffects` レイヤーが適用します
(テロップには掛かりません)。`intensity` は 0..1(省略時 0.5)。

| ID | 効果 | ジャンル親和性 | 推奨尺 |
|---|---|---|---|
| `zoomIn` | ゆっくり寄る(Ken Burns) | ビジネス・Vlog | 2〜6秒 |
| `zoomOut` | ゆっくり引く | ビジネス・Vlog | 2〜6秒 |
| `punchIn` | 一瞬でグッと寄る(リアクションズーム) | バラエティ | 1〜3秒 |
| `shake` | 画面揺れ(衝撃・爆笑) | バラエティ・ゲーム | 0.5〜1.5秒 |
| `flashWhite` | 白フラッシュ(強調・擬似トランジション) | エンタメ | 0.2〜0.4秒 |
| `flashBlack` | 黒落ち | 全般 | 0.2〜0.5秒 |
| `vignette` | 四隅を暗く(シネマ) | かっこいい・Vlog | シーン全体 |
| `monochrome` | モノクロ(回想・絶望ネタ) | バラエティ・Vlog | シーン全体 |
| `sepia` | セピア(思い出・レトロ) | Vlog | シーン全体 |
| `blur` | 全画面ブラー(場面転換・夢) | 全般 | 0.5〜2秒 |
| `dreamGlow` | ソフトグロー(エモ・美容) | かわいい・Vlog | シーン全体 |
| `glitch` | デジタルグリッチ | ゲーム・かっこいい | 0.3〜1秒 |
| `focusLines` | 集中線(マンガ的視線誘導) | バラエティ・ゲーム | 1〜3秒 |
| `sparkle` | キラキラ粒子 | かわいい・美容 | 1〜4秒 |
| `lightLeak` | 光漏れ(フィルム風) | エモ系Vlog | 1〜3秒 |

`effectData.ts` での指定例:

```ts
export const effectData: Effect[] = [
  { id: "fx1", start: 12.4, end: 13.0, type: "punchIn", intensity: 0.6 },
  { id: "fx2", start: 13.0, end: 15.5, type: "focusLines" },
  { id: "fx3", start: 30.0, end: 30.3, type: "flashWhite" }, // カット点で擬似トランジション
];
```

> トランジション(クリップ跨ぎのワイプ・ズーム等)は未実装。カット点に
> `flashWhite` / `flashBlack` / `blur` を短く置くのが現状の代替手段。

## フォントスタック

`telop/fonts.ts` に定義。macOS システムフォント優先+Google Fonts フォールバック。

| 定数 | 内容 | ジャンル |
|---|---|---|
| `FONT_GOTHIC` | ヒラギノ角ゴ → Noto Sans JP | ビジネス・バラエティ・ニュース |
| `FONT_MARU` | ヒラギノ丸ゴ → Zen Maru Gothic | かわいい・ポップ |
| `FONT_MINCHO` | ヒラギノ明朝 → Noto Serif JP | かっこいい・高級 |
| `FONT_HANDWRITING` | Klee(macOS標準) | 手書き・エッセイ風 |
| `FONT_THIN_GOTHIC` | ヒラギノサンズ細め | 映画字幕風 |

## サンプルカタログの生成

```bash
python3 scripts/render_catalog.py            # 全101本 + GIF + index.html
python3 scripts/render_catalog.py --index-only
python3 scripts/render_catalog.py --only effect
python3 scripts/render_catalog.py --skip-gif
```

出力: `catalog/{telop,animation,effect}/<ID>.mp4`、代表クリップの GIF
(`catalog/gif/`)、一覧ページ `catalog/index.html`。`--index-only` は動画を
再レンダリングせず、公開ページだけを更新します。
