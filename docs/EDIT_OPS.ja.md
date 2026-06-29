> 🌐 Language: **日本語** | [English](./EDIT_OPS.md)

# Cuerex Edit Ops — 深掘りと図解

対象実装: `scripts/edit_ops.py`（Phase 3）/ 契約: `ARCHITECTURE.md`
「`.cuerex/edit-requests.json` and `.cuerex/edit-ops.json`」節。

Edit Ops は、レンダリングの**ソース（project data）を安全に書き換える**ための
「小さく検証済みの機械操作」レイヤーです。ソース動画やデータを直接いじらず、
**dry-run（検証＋プレビュー）→ apply（適用）** の二段で確定させます。

---

## 1. なぜ Edit Ops が要るのか — 3層モデル

人間の曖昧な指示と、レンダラが食う厳密なデータの間に、**検証可能な中間表現**を
挟みます。これにより「指示は雑でよい」「適用は決定的」を両立します。

```mermaid
flowchart LR
    subgraph human["人間 / cuerex-editor"]
        REQ["Edit Request<br/>(edit-requests.json)<br/>曖昧でよい指示メモ"]
    end
    subgraph machine["Cuerex / Claude"]
        OP["Edit Op<br/>(edit-ops.json)<br/>小さく検証済みの操作"]
    end
    subgraph render["レンダリングソース"]
        DATA["Project Data<br/>(src/data/*.json / *.ts)"]
        MP4["最終 MP4"]
    end

    REQ -- "変換 (Cuerex/Claude)" --> OP
    OP -- "dry-run → apply" --> DATA
    DATA -- "Remotion render" --> MP4

    OP -. "検証だけ・書き込まない" .-> OP
```

| レイヤー | ファイル | 性質 | 例 |
|---|---|---|---|
| Edit Request | `.cuerex/edit-requests.json` | 人間可読・不正確OK・**レンダリングされない** | 「ここのテロップ強調して」 |
| Edit Op | `.cuerex/edit-ops.json` | 機械操作・**OSS と有料 cuerex-editor の共有契約** | `update_telop t12 {template:red}` |
| Project Data | `src/data/telopData.json` 等 | **唯一のレンダリングソース** | テロップ配列 |

> **重要原則**: レンダリングは *project data* だけを使う。Edit Op は計画・履歴で
> あって、レンダリング層ではない。

---

## 2. リファインメントループ（cuerex-editor）

Edit Ops は単発ではなく、レビュー→修正→再レビューの反復で使われます。

```mermaid
flowchart TD
    A["Cuerex スキル / Claude が<br/>project data を生成"] --> B["cuerex-editor で<br/>レビュー / 手修正"]
    B --> C["タイムスタンプ付き<br/>AI 指示 (edit-requests)"]
    C --> D["Cuerex が edit ops へ変換"]
    D --> E["dry-run<br/>(検証 + セマンティック差分)"]
    E -->|"OK"| F["apply<br/>(project data を書換)"]
    E -->|"検証NG"| C
    F --> B
```

---

## 3. dry-run と apply の制御フロー（実装の核）

両コマンドは共通の `plan()` を呼び、**同じ検証**を通します。違いは
「書き込むか否か」と「未対応 op を拒否するか」だけです。

```mermaid
flowchart TD
    START(["CLI: dry-run / apply"]) --> PLAN["plan(project, ops_path)"]

    subgraph planfn["plan() — 読み込みと検証"]
        L1["edit-ops.json を読む<br/>as_ops: 配列 または ops 配列を持つオブジェクト"]
        L2{"update_telop が<br/>含まれる?"}
        L3["telopData.json を読み<br/>id で索引化<br/>(重複id → error)"]
        L4["各 op をディスパッチ<br/>→ planned / errors リストへ"]
        L1 --> L2
        L2 -->|"yes"| L3 --> L4
        L2 -->|"no"| L4
    end

    PLAN --> planfn
    planfn --> HDR["ヘッダ出力<br/>(project / ops数 / mode)"]
    HDR --> ERRQ{"errors あり?"}
    ERRQ -->|"yes"| FAIL["Validation failed を表示<br/>return 1 / 書き込みなし"]
    ERRQ -->|"no"| EMPTYQ{"planned が空?"}
    EMPTYQ -->|"yes"| NOOP["No supported changes<br/>return 0"]
    EMPTYQ -->|"no"| DIFF["print_plan:<br/>セマンティック差分を表示"]

    DIFF --> MODE{"mode?"}

    MODE -->|"dry-run"| DRY["変更予定ファイルを列挙<br/>(telopData.json / seData.ts)<br/>'No files were written'<br/>return 0"]

    MODE -->|"apply"| APQ{"update_telop 以外が<br/>planned にある?"}
    APQ -->|"yes (add_se 等)"| APFAIL["Apply failed<br/>return 1 / 書き込みなし"]
    APQ -->|"no"| CHQ{"実質変更あり?<br/>(diff_fields)"}
    CHQ -->|"no"| NOEFF["No effective changes<br/>return 0"]
    CHQ -->|"yes"| WRITE["telopData.json を<br/>アトミック書込<br/>return 0"]
```

ポイント:

- **dry-run は絶対に書き込まない。** `apply` は検証通過後に *対象ファイルだけ* を書く。
- **検証は dry-run / apply で同一**（`plan()` を共有）。dry-run が通れば apply も
  同じ検証を通る。
- Phase 3 の `apply` は `update_telop` のみ。`add_se` 等が混ざると **バッチ全体を
  拒否**して何も書かない（部分適用しない）。

---

## 4. op 種別のディスパッチと Phase 3 の対応範囲

契約（`EditOp`）には多数の型がありますが、実装が対応するのは一部です。

```mermaid
flowchart TD
    OP["edit op (i番目)"] --> T{"op.type ?"}
    T -->|"add_se"| SE["validate_add_se<br/>(dry-run専用)"]
    T -->|"update_telop"| TEL["targetId 解決 →<br/>validate_patch →<br/>after=before+patch →<br/>validate_telop(after)"]
    T -->|"その他"| UNS["error:<br/>'unsupported op type in Phase 3'"]

    SE -->|"検証OK"| PSE["planned(add_se)"]
    SE -->|"NG"| ESE["errors リストに追加"]
    TEL -->|"検証OK"| PTEL["planned(update_telop)"]
    TEL -->|"NG"| ETEL["errors リストに追加"]
```

| op type | dry-run | apply | 書き込み先 | 備考 |
|---|---|---|---|---|
| `update_telop` | ✅ | ✅ | `src/data/telopData.json` | パッチを当てて再検証 |
| `add_se` | ✅（検証のみ） | ⛔ 拒否 | （`seData.ts` を *予定* 表示のみ） | apply は未対応 |
| その他（`update_se`, `add_bgm`, `*_insert_image`, `update_composition` …） | ⛔ | ⛔ | — | Phase 3 では unsupported |

> 非 telop の apply は、対応するデータファイルが「ad-hoc な TypeScript テキスト」
> ではなく**構造化データとして安全に書き換え可能**になるまで意図的にブロック。

---

## 5. バリデーションゲート（何を弾くか）

```mermaid
flowchart TD
    subgraph telopg["update_telop の検証"]
        VT1["targetId は非空文字列か"]
        VT2["telopData に targetId が存在するか"]
        VT3["patch は既知キーのみか<br/>(start/end/text/template/animation)<br/>かつ非空か"]
        VT4["patch 値の型が正しいか"]
        VT5["after: start,end ≥ 0 / end > start"]
        VT6["after: template ∈ 許可7種"]
        VT7["after: animation ∈ 許可9種"]
        VT1 --> VT2 --> VT3 --> VT4 --> VT5 --> VT6 --> VT7
    end

    subgraph seg["add_se の検証"]
        VS1["seData.ts が存在するか"]
        VS2["id 非空 / at ≥ 0"]
        VS3["src は相対パス(public/配下)で<br/>'..' 脱出しないか"]
        VS4["拡張子 ∈ mp3/wav/m4a/aac/ogg"]
        VS5["public/ 下に実ファイルが在るか"]
        VS6["volume が 0〜1 の範囲か"]
        VS1 --> VS2 --> VS3 --> VS4 --> VS5 --> VS6
    end
```

許可値（実装より）:

- **template (7)**: `whiteBlue`, `whiteBlueV2`, `red`, `orangeGradient`,
  `blackOnWhite`, `cruelNavy`, `purpleGradient`
- **animation (9)**: `none`, `slideIn`, `fadeOnly`, `slideFromLeft`,
  `fadeBlurFromBottom`, `slideLeftFadeBlur`, `fadeFromRight`, `fadeFromLeft`,
  `charByChar`
- **patch キー (5)**: `start`, `end`, `text`, `template`, `animation`
- **音声拡張子**: `.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`

検証は**全 op を走査してエラーを蓄積**し、1件でもあれば中断（部分適用しない）。

---

## 6. 安全な書き込み（アトミック）

`apply` の書き込みは「途中で壊れた半端ファイルを残さない」ように、同一ディレクトリ
に一時ファイルを作って `os.replace` で原子的に差し替えます。

```mermaid
sequenceDiagram
    participant A as apply_ops
    participant FS as ファイルシステム
    A->>FS: mkstemp(同ディレクトリに .edit-ops-*.json)
    A->>FS: json.dump(next_telops) を一時ファイルへ
    A->>FS: os.replace(tmp, telopData.json)
    Note over FS: 同一FS内の rename = アトミック<br/>読み手は旧 or 新のどちらかしか見ない
    A-->>A: 失敗時は一時ファイルを unlink
```

---

## 7. update_telop の状態遷移（before → after）

`after = {**before, **patch}`。つまり **patch は差分マージ**で、触れないフィールドは
保持されます。`after` 全体を再検証してから初めて planned になります。

```mermaid
stateDiagram-v2
    [*] --> Loaded: telopData.json から before
    Loaded --> Merged: after = before + patch
    Merged --> Validated: validate_telop(after)
    Validated --> Planned: OK
    Validated --> Rejected: enum/時間/型 NG
    Planned --> NoOp: diff_fields が空
    Planned --> Written: 実質変更あり → アトミック書込
    Rejected --> [*]
    NoOp --> [*]
    Written --> [*]
```

---

## 8. Edit Request のライフサイクル（契約上の status）

`EditRequest.status`（`ARCHITECTURE.md` の型）。実装はまだ requests を直接は
扱わないが、cuerex-editor 連携での想定遷移はこうなります。

```mermaid
stateDiagram-v2
    [*] --> open: 指示メモ作成
    open --> planned: edit op に変換
    planned --> applied: apply 成功
    planned --> rejected: 検証NG / 不要
    open --> rejected: 取り下げ
    applied --> [*]
    rejected --> [*]
```

---

## 9. 使い方（クイックリファレンス）

```bash
# 検証 + プレビュー（書き込まない）
python scripts/edit_ops.py dry-run .cuerex/edit-ops.json --project .

# 検証 + 適用（update_telop のみ project data を書く）
python scripts/edit_ops.py apply .cuerex/edit-ops.json --project .
```

入力例（`.cuerex/edit-ops.json`）:

```json
[
  { "id": "op_001", "type": "update_telop", "targetId": "t12",
    "patch": { "template": "red", "animation": "charByChar" },
    "reason": "強調したい" },
  { "id": "op_se_001", "type": "add_se", "at": 5.7,
    "src": "se/pop.mp3", "volume": 0.72, "reason": "オチを締める" }
]
```

出力規約: **レポートは stdout、エラーは stderr**。終了コードは
`0`=成功 / `1`=検証失敗・apply不可。

---

## 10. 設計の不変条件（まとめ）

- dry-run は副作用ゼロ。apply は検証通過後に対象ファイルのみ書く。
- dry-run と apply は同一検証（`plan()` 共有）。
- バッチは all-or-nothing（部分適用しない）。
- 書き込みはアトミック（temp + `os.replace`）。
- レンダリングは project data のみ。Edit Op は計画/履歴。

> 関連: [`../ARCHITECTURE.md`](../ARCHITECTURE.md)（契約・全 EditOp 型）/
> [`../scripts/README.md`](../scripts/README.md)（CLI リファレンス）
