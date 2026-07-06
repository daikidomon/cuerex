> 🌐 Language: **日本語** | [English](./EDIT_PATTERNS.md)

# 編集演出パターン大全(日本・米国・英国・欧州)

テロップ×エフェクト×SE×タイミングの「組み合わせとして定番化した演出」のカタログ。
3層で構成される:

1. **実装レシピ** — `presets/patterns.json`(39種)。cuerex の部品にマッピング済みで、
   `/cuerex-subtitles` `/cuerex-effects` `/cuerex-se` がビートに合わせて自動適用できる。
   サンプル動画: `python3 scripts/render_catalog.py --only pattern` → `catalog/index.html`
2. **知識カタログ** — 本書。実装外(構成・カット割り・音響設計)の型も含む約130パターン。
3. **適用原則** — 末尾。ズレ0.1秒問題・頻度制限・無音のタメなどの横断ルール。

## 世界の演出文法比較

| 機能 | 日本 | 米国 | 英国 | 欧州大陸 |
|---|---|---|---|---|
| 発言の強調 | 装飾テロップ+SE | 音楽・SE・ズーム | 皮肉ナレーター | 音楽の抜き差し |
| ツッコミ | ツッコミテロップ | flashback・snap zoom | voiceover(Come Dine with Me型) | マスコット/キャラ装置に委譲 |
| 笑いどころの明示 | テロップ+ワイプ+笑いSE | 実観客+sidekick | 実観客+間(沈黙) | 観客の生リアクション |
| 盛り上がりの可視化 | でか文字テロップ | braam/riser+無音 | 同左 | 物理演出(紙吹雪・照明・pyro) |
| 画面テキスト | 常時・自由裁量 | lower thirds+"Coming up"のみ | QI klaxon等の儀式化ギミックのみ | スコア・タイマー等の進行管理のみ |

- 日本=「編集(ポスプロ)で感情を足す」/欧米=「装置・音・顔で感情を起こし、編集は切り取る」。
- ただし YouTube 世代(MrBeast型・Vine Boom文法)では世界的に日本型の高密度テキスト+SE編集に収斂している。
- Cuerex は日本型が主戦場だが、`cool-vlog` 系では欧米型(テロップ最小・音と間で語る)に寄せるのが正解。

## 実装レシピ一覧(presets/patterns.json)

各レシピは `telop`(template×animation)+`effects`(atSec=ビートからの相対秒)+`se`(ヒント)を持つ。
適用方法: ビート時刻に `atSec` を加算して `telopData.json` / `effectData.ts` / `seData.ts` に展開する。

### バラエティ(23)

| ID | 場面 | レシピ骨子 | SE |
|---|---|---|---|
| `reaction-don` | 衝撃・オチ | varietyDouble×zoomPunch + punchIn/shake/focusLines | デデーン(同一フレーム) |
| `tsukkomi-light` | 軽いツッコミ | varietyYellow×popIn | ポン |
| `piko-hammer-callout` | 解決方法・比較項目の説明札 | hammerCallout×none | ピコピコハンマー(同一フレーム) |
| `tsukkomi-strong` | 怒りツッコミ | red×zoomPunch + shake | バーン! |
| `suberi` | スベり・虚無 | cinemaSubtitle×shake + monochrome | チーン(BGM急停止) |
| `kaisou` | 回想 | coolMincho×fadeOnly + flashWhite→sepia+vignette | シュイーン+オルゴール |
| `replay` | リプレイ | varietyWhite×popIn + flashWhite→zoomIn | キュルキュル |
| `kokoro-no-koe` | 心の声 | handwriting×fadeOnly | ポワン |
| `gion-gaan` | ガーン | purpleGradient×dropIn + monochrome+vignette | ガーン |
| `gion-kiraan` | キラーン | neonCyan×popIn + sparkle | キラーン |
| `zawazawa` | 不穏 | cruelNavy×shake + vignette | ざわめき |
| `aori-yokoku` | 引っ張り予告 | orangeGradient×zoomPunch + blur+zoomIn | ドドン |
| `daiseikou` | ドッキリ成功 | popShadow×dropIn + flashWhite+sparkle | テッテレー |
| `setsu-board` | 説ボード(水ダウ式) | coolMincho×fadeOnly + flashBlack+vignette | 和太鼓ドン |
| `maru-batsu` | ○×判定 | red×zoomPunch + flashWhite | ガシャン+ピンポン/ブブー |
| `zekkei-don` | 絶景公開 | luxuryGold×zoomPunch + flashWhite+zoomOut | 無音タメ→壮大BGM |
| `aori-vtr` | 煽りVTR(M-1式) | coolMincho×tracking + monochrome+vignette | 重厚ナレ+ロック |
| `out-sengen` | アウト宣告(ガキ使式) | breakingRed×zoomPunch + flashWhite+shake | デデーン→0.5秒→名前コール |
| `jonetsu-parody` | 密着ドキュメント風 | handwriting×fadeOnly + vignette+zoomIn | ヴァイオリンBGM |
| `happyou-tame` | 発表前の溜め | bizBlackBand×fadeOnly + vignette | 心臓音→全無音→爆発音 |
| `jokyo-data` | 状況データ常駐 | cinemaSubtitle×none | なし |
| `sizzle-gourmet` | 飯テロ | coolMincho×fadeOnly + zoomIn+dreamGlow | ジュワァ(シズル音) |
| `golden-buzzer` | 満場一致(Got Talent式) | luxuryGold×popIn + flashWhite+sparkle+dreamGlow | バズラー→祝祭BGM |

### ニュース・情報(3)

| ID | 場面 | レシピ骨子 | SE |
|---|---|---|---|
| `obi-news` | 帯テロップ | newsLowerThird×slideFromLeft | シュッ→ポン |
| `sokuhou` | 速報 | breakingRed×wipeRight + flashWhite | 速報チャイム風 |
| `name-super` | 出演者名 | bizNavyBand×slideFromLeft | ポン(小) |

### ビジネス・解説(3)

| ID | 場面 | レシピ骨子 | SE |
|---|---|---|---|
| `kyocho-word` | 強調ワード | markerYellow×zoomPunch | ビシッ/キラッ |
| `chapter-card` | 章タイトル | bizNavyBand×tracking + flashBlack | シャキーン+BGM切替 |
| `point-tsumiage` | 要点積み上げ | bizWhiteBand×slideFromLeft(行ごと) | ポン反復→最終行ドン |

### ショート・縦型(5)

| ID | 場面 | レシピ骨子 | SE |
|---|---|---|---|
| `hook-dekamoji` | 冒頭フック | popShadow×zoomPunch + punchIn | ドン+BGM頭 |
| `muon-text` | 無音テキスト導入 | bizBlackBand×fadeOnly | あえて無音 |
| `countdown-rank` | ランキング番号 | popShadow×dropIn + flashWhite | ドン/ドラムロール |
| `jikan-keika` | 時間経過 | bizBlackBand×fadeOnly + flashBlack | シュッ/ヒュン |
| `vine-boom` | ミームズーム | popShadow×zoomPunch + punchIn+shake | Vine Boom |

### かっこいい・シネマ(3) / かわいい(2)

| ID | 場面 | レシピ骨子 | SE |
|---|---|---|---|
| `cinema-title` | Vlogタイトル | coolMincho×blurIn + vignette | 環境音+BGM立ち上がり |
| `flash-tenkan` | 場面転換 | cinemaSubtitle×fadeOnly + flashWhite | ライザー+環境音Jカット |
| `emo-ending` | エモ余韻 | handwriting×charByChar + sepia+lightLeak+zoomIn | ローファイBGM |
| `kirakira-pururun` | 神コスメ紹介 | cuteMaruPink×popIn + sparkle(0.2秒遅れ) | キラーン+ぷよん |
| `cute-toutoi` | 尊い | cutePop×pulse + dreamGlow+sparkle | ポポポポン |

## 知識カタログ(実装外も含む網羅リスト)

対応欄: ✅=レシピあり / 🔧=既存部品で手動再現可(cutData・構成・複数telop) / ⬜=要新機能。

### 日本のテレビバラエティ

| パターン | 骨子 | 対応 |
|---|---|---|
| ツッコミテロップ三段活用(ロンハー式) | 強度3段でデザイン階層化(白明朝→赤→極太+似顔絵)。第3段は10分に1〜2回 | ✅ tsukkomi-light/strong + reaction-don |
| ドン!+ズーム+テロップ | SE・ズーム・テロップを完全同時発火 | ✅ reaction-don |
| スベり演出(無音落ち) | BGM急停止→チーン→細明朝→白黒 | ✅ suberi |
| 3段オチ(フリ→オチ→リアクション) | オチ後の「擦り」パートが笑いを増幅 | 🔧 構成(cutData)+reaction-don/replay |
| リプレイ演出 | 同カット繰り返し+2回目はズーム/スロー | ✅ replay(繰り返しはcutData) |
| ヒキ笑い(引き画+ガヤ) | オチ後に引き画+笑い声。ドリフ由来のラフトラック | 🔧 cutData+seData |
| ワイプ(小窓リアクション) | 画面隅小窓に常時リアクション(まる見え発祥) | 🔧 compose編集モードのPiP |
| 回想(モノクロ/セピア) | 波形/白フラッシュ転換+セピア+明朝ナレ | ✅ kaisou |
| 心の声テロップ | 会話テロップとデザイン分離、カッコ書き | ✅ kokoro-no-koe |
| 擬音テロップ(ガーン/キラーン/ザワザワ) | オノマトペでか載せ+対応SE同時 | ✅ gion-gaan/kiraan/zawazawa |
| クイズの型(出題→シンキング→正解) | 出題ジングル+ループBGM+溜め0.5〜1秒→ピンポン/ブブー | ✅ maru-batsu + happyou-tame |
| カウントダウン | 数字でか文字+時計SE+ゼロで衝撃 | 🔧 telop連打+flashWhite |
| CMまたぎ/山場CM | 「この後まさかの…!」+巻き戻し再開。86%が不快と回答、アンチ演出も成立 | ✅ aori-yokoku(乱用注意) |
| OPあおりダイジェスト | 見どころ高速カット+ドンSE連打 | 🔧 cutData+hook-dekamoji |
| 進行テロップ(時間経過) | 「そして1週間後…」+転換SE | ✅ jikan-keika |
| ブリッジ/アイキャッチ | コーナー名1枚画+アタックSE 1〜2秒 | ✅ chapter-card |
| 帯テロップ+SE | 帯スライドイン→文字0.5テンポ遅れ | ✅ obi-news |
| 速報演出 | 速報帯+チャイム風+点滅 | ✅ sokuhou |
| サイドスーパー | 番組名/コーナー名の常駐表示 | 🔧 segmentTitle |
| 出演者名スーパー | 初登場時に名前+肩書き数秒 | ✅ name-super |
| フリップ芸/段階開示 | 隠し→1枚ずつめくる。めくり先にオチ | ⬜(insertImage連打で近似可) |
| 箇条書き順次表示 | 1行ずつ+同一SE反復→最終行だけ強く | ✅ point-tsumiage |
| 強調ワード色替え・拡大 | キーワードのみ色+ポップ+小SE | ✅ kyocho-word(行分割で近似) |
| コメントフォロー(要約テロップ) | 全発言でなく面白い発言だけ抜粋。話者色分け | 🔧 /cuerex-subtitles の基本動作 |
| フォント演技(感情フォロー) | 爆笑=極太ポップ体/悲しみ=細明朝/エモ=明朝グラデ | 🔧 テンプレ切替で表現 |
| SE三系統の役割固定 | 衝撃(デデーン)/脱力(チーン)/決定(ポン)をストックし固定 | 🔧 /cuerex-se の運用原則 |
| 大成功プラカード | リアクション最高潮→「大成功」+テッテレー+紙吹雪 | ✅ daiseikou |
| モニタリング2画面 | ターゲット視点(粗画質)+見守り側の分割 | ⬜(compose拡張が必要) |
| 説ボード(水ダウ) | 黒背景+毛筆明朝「〇〇説」+和風アタック | ✅ setsu-board |
| 作戦名・ミッション発生 | 軍事/ゲームUI風+サイレン+箇条書き順出し | 🔧 breakingRed+point-tsumiage |
| ターゲットカルテ | 顔写真+パラメータ★表示+紙めくりSE | ⬜(insertImageで近似) |
| ガヤテロップ多層 | メイン(大)+ガヤ(小・色違い)の2層、0.2〜0.5秒ずらし | 🔧 telop2本を時間差配置 |
| フリップ「溜めて開く」 | 伏せ→せーの→一斉オープン+シャキーン→笑い待ち | 🔧 cutData+maru-batsu |
| IPPON式ゲージ | リアルタイム採点ゲージ+満点フラッシュ | ⬜ |
| トーナメント表 | 勝者名がライン移動+ヒュンSE | ⬜(insertImage) |
| シズル(飯テロ三点セット) | 超寄りスロー+ジュワァSE+体言止めナレ | ✅ sizzle-gourmet |
| 値段当てカウンター | 桁回転→停止、高額ドーン/安値パフッ | ⬜ |
| 地図+移動線 | 地図ズーム+点線アニメ+乗り物アイコン | ⬜(insertClipで近似) |
| 状況データ常駐 | 時刻/気温/歩数のデジタル表示 | ✅ jokyo-data |
| 絶景タメ→ドーン | 背中越し→無音→超ワイド+壮大BGM | ✅ zekkei-don |
| 検証条件ルール画面 | 黒板風1項目ずつ+禁止事項赤字 | ✅ point-tsumiage 転用 |
| ○×判定スタンプ | ガシャン+ピンポン/ブブー。判定者を一瞬見せてから | ✅ maru-batsu |
| メーター/ゲージ | 辛さ・危険度を疑似計測CG | ⬜ |
| モザイク+ピー音 | 演出としての自主規制。コンマ数F早めに入れる | ⬜(音声編集) |
| 映す価値なし(CG消去) | 最下位を画面から消す(格付け式) | ⬜ |
| 連勝カウンター常駐 | 実績数値の常駐がキャラを作る | 🔧 jokyo-data 転用 |
| 出囃子+暗転登場 | ネタ中は演出ゼロ、前後に集中(M-1式) | 🔧 構成原則 |
| 煽りVTR | モノクロ+独白+重厚ナレ+明朝決め台詞 | ✅ aori-vtr |
| 審査発表の溜め | 無音2〜4秒+心臓音+顔交互カット | ✅ happyou-tame |
| 密着パロディ(情熱大陸風) | 手書きタイトル+ヴァイオリン+「〇〇、△歳。」 | ✅ jonetsu-parody |
| ナレーションツッコミ(夜ふかし式) | 抑揚のない敬語で毒。ツッコミ部のみ黄色 | 🔧 テロップ色替えで近似 |
| デデーン+名前コール | 音=有罪確定の条件反射。0.5秒の間が核 | ✅ out-sengen |
| プレゼン大会型(アメトーーク式) | カテゴリ宣言ボード+共感ガヤ厚盛り | 🔧 setsu-board+ガヤ多層 |
| 賞金カウンター常駐(逃走中式) | 増加カウンター+自首ジレンマの可視化 | ⬜ |
| 全無音のタメ | 音を全部抜いて0.5〜2秒→全解禁。最重要汎用技術 | 🔧 BGM/SE設計 |
| 出囃子文化 | 人物/コーナー固有の登場曲で予告 | 🔧 bgm/seData |

### 日本の YouTube / ショート

| パターン | 骨子 | 対応 |
|---|---|---|
| ジェットカット+全発言テロップ | 無音ゼロ・隙間ゼロのジャンプカット | 🔧 /cuerex-cut の基本動作 |
| コールドオープン | ハイライト先出し15秒→OP→挨拶 | 🔧 cutData+aori-yokoku |
| リアクション演出 | パンチイン+集中線+デデーン | ✅ reaction-don |
| 失敗・スベり演出 | ズーム+チーン+モノクロ+www | ✅ suberi |
| 話者色分け+心の声 | 話者ごと色固定+丸ゴ括弧の内心 | 🔧 テンプレ使い分け+kokoro-no-koe |
| 常設ロゴ+コーナータイトル | サイドスーパー+全画面タイトルカード | 🔧 segmentTitle+chapter-card |
| 要点積み上げ表示 | 1行ずつ追加・既出行は残す | ✅ point-tsumiage |
| ホワイトボード型(中田式) | テロップ最小・板書が主役・パンチイン | 🔧 effects punchIn のみ |
| 章タイトルカード | ベタ背景+番号+大見出し1.5〜3秒 | ✅ chapter-card |
| 強調ワード色替え+拡大 | 発声と同時にポップ | ✅ kyocho-word |
| 図解インサート | 図解フルスクリーン+要素順次アニメ | 🔧 insertImage+point-tsumiage |
| 切り抜き縦型変換 | 上帯見出し+下部フルテロップ+顔重心クロップ | 🔧 common テンプレ+telop |
| 中央デカ文字フック | 冒頭0〜2秒で10文字級 | ✅ hook-dekamoji |
| 1〜2秒テンポカット+音ハメ | ビートにカット/ズーム/テロップを吸着 | 🔧 cutData+SE設計 |
| カラオケ風ハイライト字幕 | 発声中の単語だけ色替え | ⬜(単語単位ハイライト未実装) |
| カウントアップ/ダウン形式 | 番号カード全転換+1位を最強演出 | ✅ countdown-rank |
| ループ構成 | 終わりが冒頭のフリになる設計 | 🔧 構成(cutData) |
| 無音ナレーション導入 | 意味深テキストのみ+あえて無音 | ✅ muon-text |
| Before/After | 分割/スワイプ+After側グロー | ⬜(分割比較未実装) |
| レンズ隠しトランジション | 手でパッ+BGMセクション同期 | 🔧 撮影+flash-tenkan |
| シネマタイトル(トラッキング+ブラー) | 細身書体+字間+スロー背景 | ✅ cinema-title |
| 白フラッシュ/黒フェード転換 | 2〜3F+環境音Jカット | ✅ flash-tenkan / jikan-keika |
| ビート同期モンタージュ | キメでパンチイン、ドロップで連打カット | 🔧 cutData+punchIn |
| 光漏れ+スロー | エモピークで1動画2〜3回 | ✅ emo-ending(lightLeak) |
| キラキラ+ぷるんテロップ | パステル袋文字+0.2秒遅れキラキラ | ✅ kirakira-pururun |
| ハート/スタンプ連打 | 0.1秒間隔のスタンプポップ | ⬜(スタンプ素材) |

### 米国(リアリティ/レイトナイト/ゲームショー)

| パターン | 骨子 | 対応 |
|---|---|---|
| Confessional Cutaway | 事件の前後に一人称インタビュー挿し | 🔧 cutData(素材があれば) |
| Dramatic Zoom + Bass Hit | 急ズーム+低音、テキストなしで成立 | ✅ reaction-don(テロップ省略運用) |
| Bowed Cymbal Tension | 擦りシンバルで気まずさ・対立を敷く | 🔧 seData |
| Freeze Frame + Record Scratch | 「そう、これが俺」型フック | ⬜(フリーズ未実装) |
| Flashback Cutaway(受け編集) | 矛盾発言→0.5秒後に過去映像 | 🔧 cutData+kaisou |
| Lower Thirds 文化 | 名前・肩書きを登場時1回だけ | ✅ name-super |
| Elimination Dramatic Pause | 5秒を30〜60秒に引き延ばす溜め | ✅ happyou-tame+cutData |
| "Coming up" Tease | CM前ハイライト+巻き戻し再開 | ✅ aori-yokoku |
| Monologue Rhythm | オチ→観客リアクション2〜3秒泳がせ | 🔧 cutData |
| OTSグラフィック | 肩越しボックスで画像オチ | 🔧 insertImage |
| 正解/不正解SEの共有語彙 | Losing Horn等、番組超えでミーム化 | 🔧 seData |
| Big Reveal | ドラムロール→開放→ファンファーレ+絶叫 | ✅ zekkei-don+happyou-tame |
| MrBeast リテンション編集 | 停滞ゼロ+金額カウンター+3分毎の再点火 | 🔧 構成原則(カウンターは⬜) |
| Vine Boom + Zoom | 音が鳴ったら画面が動く | ✅ vine-boom |
| Video Essay 文法 | 章カード+引用カード+Ken Burns | ✅ chapter-card+zoomIn+insertImage |
| Pop-Up Video | 情報バブル+ポップ音(西洋テロップ文化の源流) | 🔧 telop転用 |
| Mockumentary Snap Zoom | カメラ自体がツッコミ役 | ⬜(撮影技法) |

### 英国

| パターン | 骨子 | 対応 |
|---|---|---|
| QI Klaxon(誤答晒し) | クラクション+黒地白文字で誤答をデカ表示 | 🔧 breakingRed+flashWhite+SE |
| スコアのジョーク化 | 採点表示そのものを茶番にする | 🔧 運用(テキスト内容) |
| Taskmaster VT文法 | 課題朗読の儀式+VT→スタジオ往復+沈黙 | 🔧 構成 |
| 皮肉ナレーションVT(Come Dine with Me) | 笑いの付加価値をほぼ音声だけで生成 | 🔧 ナレーション収録 |
| コメディアン・ナレーター(Love Island) | ツッコミ+あだ名+メタ発言のアフレコ | 🔧 同上 |
| "I've got a text!" | 通知SE→全員集合→メッセージ全文表示+音読 | 🔧 bizBlackBand+SE |
| 牧歌的インサート(Bake Off) | 緊張の合間にリス・羊カットで呼吸 | 🔧 cutData/insertClip |
| Innuendo+リアクションカット | テロップ無しでカット割りだけで察しさせる | 🔧 cutData |

### 欧州大陸

| パターン | 骨子 | 対応 |
|---|---|---|
| Douze Points の溜め | 小さい結果は自動処理、最大の結果だけ人力で溜める | ✅ happyou-tame(原則転用) |
| Golden Buzzer | 押下0.5秒で金照明+紙吹雪。シーズン1回の希少性 | ✅ golden-buzzer |
| Blind Audition 椅子回転 | 情報の非対称+判定者の手元・迷いを被写体化 | ⬜(装置) |
| 泣きVT→本番の対比 | 静・暗のVT→動・明のステージで第一声を増幅 | 🔧 kaisou+構成 |
| Pimp Slot(トリ枠) | 並び順自体が演出資源 | 🔧 構成 |
| ジャッジ・カットアウェイ文法 | 出来事→0.5〜1秒の顔→次、のサンドイッチ | 🔧 cutData |
| 賭け+罰ゲーム連動(Wetten dass) | 挑戦の成否に第三者の運命を連動 | 🔧 企画構成 |
| 累進スコアリング(Schlag den Raab) | 後半ほど配点が重く離脱を防ぐ | 🔧 企画構成 |
| 失敗コストの可視化(Fort Boyard) | 時間切れ=ロックイン/手がかり爆発 | 🔧 企画構成 |
| 儀式の反復(Tapiro d'oro等) | 毎回同じ小道具・手順が「待ってました」を生む | 🔧 運用原則 |
| 無礼のキャラ委譲(Gabibbo/パペット) | 聞きにくいことはマスコットに言わせる | 🔧 企画構成 |
| Diary Room(告白部屋) | 内心の実況トラック=欧州版テロップ注釈 | 🔧 cutData(素材) |
| 追放の夜の儀式 | 読み上げ+長い沈黙+退場の儀式化 | ✅ happyou-tame 転用 |
| グリーンルーム/ポストカード | 転換の「間」をコンテンツ化 | 🔧 構成 |

## 適用原則(横断ルール)

1. **同一フレーム原則** — テロップとSEのズレは0.1秒で面白さ半減。パターン適用時は
   telop/effect/SE の `atSec` を同じビート基準で展開する。
2. **SE三系統の役割固定** — 衝撃(デデーン)/脱力(チーン)/決定(ポン)。全テロップに
   音を付けず強度設計する。「効果音が多すぎる」は視聴者離れの代表要因。
3. **頻度制限も型の一部** — 最大火力(reaction-don, golden-buzzer)は10分に1〜2回。
   lightLeak は1動画2〜3回。aori-yokoku の乱用は嫌悪される(86%が不快)。
4. **全無音のタメ** — 山場の直前に音を全部抜く0.5〜2秒が、発表・絶景・ネタばらし
   すべての落差を作る(日欧米共通の最重要技術)。
5. **音ハメ** — ズーム/テロップ/カットを BGM の打点に合わせるのがジャンル横断の
   「プロっぽさ」の条件。
6. **ジャンルで文法を切り替える** — 日本型(テロップ主導)か欧米型(音・顔・間の
   主導)かをスタイルテンプレートで決め、混ぜない。`cool-vlog` はテロップ最小が正解。

## 出典

各パターンの出典 URL は調査レポート原本を参照(テロップ大百科、video-knowledge、
Filmora、各番組 Wikipedia、TV Tropes、frame.io、Know Your Meme、SAGE の telop 研究ほか
約120ソース)。本書は要点のみを転載している。
