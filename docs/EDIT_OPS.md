> 🌐 Language: **English** | [日本語](./EDIT_OPS.ja.md)

# Cuerex Edit Ops — Deep Dive & Diagrams

Implementation: `scripts/edit_ops.py` (Phase 3) / Contract: `ARCHITECTURE.md`,
the "`.cuerex/edit-requests.json` and `.cuerex/edit-ops.json`" section.

Edit Ops is the layer of **small, validated machine operations** that safely
rewrite the render source (*project data*). It never touches the source video or
data directly: every change is confirmed in two steps —
**dry-run (validate + preview) → apply (write)**.

---

## 1. Why Edit Ops exist — the three-layer model

A **validatable intermediate representation** sits between a human's loose
instructions and the strict data the renderer consumes. This lets instructions
be sloppy while application stays deterministic.

```mermaid
flowchart LR
    subgraph human["Human / cuerex-editor"]
        REQ["Edit Request<br/>(edit-requests.json)<br/>loose, human-readable notes"]
    end
    subgraph machine["Cuerex / Claude"]
        OP["Edit Op<br/>(edit-ops.json)<br/>small, validated operation"]
    end
    subgraph render["Render source"]
        DATA["Project Data<br/>(src/data/*.json / *.ts)"]
        MP4["Final MP4"]
    end

    REQ -- "convert (Cuerex/Claude)" --> OP
    OP -- "dry-run → apply" --> DATA
    DATA -- "Remotion render" --> MP4

    OP -. "validate only, never writes" .-> OP
```

| Layer | File | Nature | Example |
|---|---|---|---|
| Edit Request | `.cuerex/edit-requests.json` | human-readable, may be imprecise, **never rendered** | "emphasize this telop" |
| Edit Op | `.cuerex/edit-ops.json` | machine operation, **shared contract between OSS Cuerex and paid cuerex-editor** | `update_telop t12 {template:red}` |
| Project Data | `src/data/telopData.json`, etc. | **the only render source** | telop array |

> **Key principle**: the render uses *project data* only. Edit Ops are
> planning/history, not a render layer.

---

## 2. The refinement loop (cuerex-editor)

Edit Ops are not one-shot — they are used in a review → fix → re-review loop.

```mermaid
flowchart TD
    A["Cuerex skill / Claude<br/>produces project data"] --> B["Review / manual fix<br/>in cuerex-editor"]
    B --> C["Timestamped AI<br/>instructions (edit-requests)"]
    C --> D["Cuerex converts them to edit ops"]
    D --> E["dry-run<br/>(validate + semantic diff)"]
    E -->|"OK"| F["apply<br/>(rewrite project data)"]
    E -->|"validation fails"| C
    F --> B
```

---

## 3. dry-run vs apply control flow (the heart of it)

Both commands call the same `plan()` and run the **same validation**. They
differ only in "does it write?" and "does it reject unsupported ops?".

```mermaid
flowchart TD
    START(["CLI: dry-run / apply"]) --> PLAN["plan(project, ops_path)"]

    subgraph planfn["plan() — load and validate"]
        L1["read edit-ops.json<br/>as_ops: array, or object with an ops array"]
        L2{"any update_telop?"}
        L3["read telopData.json<br/>index by id<br/>(duplicate id → error)"]
        L4["dispatch each op<br/>→ planned / errors lists"]
        L1 --> L2
        L2 -->|"yes"| L3 --> L4
        L2 -->|"no"| L4
    end

    PLAN --> planfn
    planfn --> HDR["print header<br/>(project / ops count / mode)"]
    HDR --> ERRQ{"any errors?"}
    ERRQ -->|"yes"| FAIL["print 'Validation failed'<br/>return 1 / no write"]
    ERRQ -->|"no"| EMPTYQ{"planned empty?"}
    EMPTYQ -->|"yes"| NOOP["No supported changes<br/>return 0"]
    EMPTYQ -->|"no"| DIFF["print_plan:<br/>semantic diff"]

    DIFF --> MODE{"mode?"}

    MODE -->|"dry-run"| DRY["list files that would change<br/>(telopData.json / seData.ts)<br/>'No files were written'<br/>return 0"]

    MODE -->|"apply"| APQ{"any non-update_telop<br/>in planned?"}
    APQ -->|"yes (e.g. add_se)"| APFAIL["Apply failed<br/>return 1 / no write"]
    APQ -->|"no"| CHQ{"any effective change?<br/>(diff_fields)"}
    CHQ -->|"no"| NOEFF["No effective changes<br/>return 0"]
    CHQ -->|"yes"| WRITE["atomic write<br/>telopData.json<br/>return 0"]
```

Takeaways:

- **dry-run never writes.** `apply` writes *only the affected files* after
  validation passes.
- **Validation is identical for dry-run and apply** (shared `plan()`). If
  dry-run passes, apply runs the same checks.
- Phase 3 `apply` is `update_telop` only. If `add_se` (etc.) is mixed in, the
  **whole batch is rejected** and nothing is written (no partial apply).

---

## 4. Op-type dispatch and Phase 3 coverage

The contract (`EditOp`) has many types; the implementation covers a subset.

```mermaid
flowchart TD
    OP["edit op (i-th)"] --> T{"op.type ?"}
    T -->|"add_se"| SE["validate_add_se<br/>(dry-run only)"]
    T -->|"update_telop"| TEL["resolve targetId →<br/>validate_patch →<br/>after=before+patch →<br/>validate_telop(after)"]
    T -->|"anything else"| UNS["error:<br/>'unsupported op type in Phase 3'"]

    SE -->|"valid"| PSE["planned(add_se)"]
    SE -->|"invalid"| ESE["append to errors list"]
    TEL -->|"valid"| PTEL["planned(update_telop)"]
    TEL -->|"invalid"| ETEL["append to errors list"]
```

| op type | dry-run | apply | Writes to | Notes |
|---|---|---|---|---|
| `update_telop` | ✅ | ✅ | `src/data/telopData.json` | patch is applied, then re-validated |
| `add_se` | ✅ (validate only) | ⛔ rejected | (`seData.ts` shown as *would change* only) | apply unsupported |
| others (`update_se`, `add_bgm`, `*_insert_image`, `update_composition`, …) | ⛔ | ⛔ | — | unsupported in Phase 3 |

> Non-telop apply is intentionally blocked until the corresponding data files can
> be **rewritten safely as structured data** rather than ad-hoc TypeScript text.

---

## 5. The validation gate (what gets rejected)

```mermaid
flowchart TD
    subgraph telopg["update_telop validation"]
        VT1["targetId is a non-empty string"]
        VT2["targetId exists in telopData"]
        VT3["patch has only known keys<br/>(start/end/text/template/animation)<br/>and is non-empty"]
        VT4["patch value types are correct"]
        VT5["after: start,end ≥ 0 / end > start"]
        VT6["after: template ∈ 7 allowed"]
        VT7["after: animation ∈ 9 allowed"]
        VT1 --> VT2 --> VT3 --> VT4 --> VT5 --> VT6 --> VT7
    end

    subgraph seg["add_se validation"]
        VS1["seData.ts exists"]
        VS2["id non-empty / at ≥ 0"]
        VS3["src is relative (under public/)<br/>and does not escape via '..'"]
        VS4["extension ∈ mp3/wav/m4a/aac/ogg"]
        VS5["the asset file exists under public/"]
        VS6["volume is within 0..1"]
        VS1 --> VS2 --> VS3 --> VS4 --> VS5 --> VS6
    end
```

Allowed values (from the implementation):

- **template (7)**: `whiteBlue`, `whiteBlueV2`, `red`, `orangeGradient`,
  `blackOnWhite`, `cruelNavy`, `purpleGradient`
- **animation (9)**: `none`, `slideIn`, `fadeOnly`, `slideFromLeft`,
  `fadeBlurFromBottom`, `slideLeftFadeBlur`, `fadeFromRight`, `fadeFromLeft`,
  `charByChar`
- **patch keys (5)**: `start`, `end`, `text`, `template`, `animation`
- **audio extensions**: `.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`

Validation **scans all ops and accumulates errors**; one error aborts the whole
run (no partial apply).

---

## 6. Safe (atomic) write

`apply` writes via a temp file in the same directory and swaps it in with
`os.replace`, so a crash never leaves a half-written file behind.

```mermaid
sequenceDiagram
    participant A as apply_ops
    participant FS as Filesystem
    A->>FS: mkstemp(.edit-ops-*.json in same dir)
    A->>FS: json.dump(next_telops) to temp file
    A->>FS: os.replace(tmp, telopData.json)
    Note over FS: rename within one FS is atomic<br/>readers see either old or new, never partial
    A-->>A: on failure, unlink the temp file
```

---

## 7. update_telop state transitions (before → after)

`after = {**before, **patch}` — the patch is a **shallow merge**, so untouched
fields are preserved. The whole `after` is re-validated before it becomes
planned.

```mermaid
stateDiagram-v2
    [*] --> Loaded: before from telopData.json
    Loaded --> Merged: after = before + patch
    Merged --> Validated: validate_telop(after)
    Validated --> Planned: OK
    Validated --> Rejected: enum/time/type invalid
    Planned --> NoOp: diff_fields empty
    Planned --> Written: real change → atomic write
    Rejected --> [*]
    NoOp --> [*]
    Written --> [*]
```

---

## 8. Edit Request lifecycle (status, per contract)

`EditRequest.status` (the type in `ARCHITECTURE.md`). The implementation does not
yet handle requests directly, but the intended transitions in the
cuerex-editor integration are:

```mermaid
stateDiagram-v2
    [*] --> open: instruction note created
    open --> planned: converted to an edit op
    planned --> applied: apply succeeds
    planned --> rejected: validation fails / not needed
    open --> rejected: withdrawn
    applied --> [*]
    rejected --> [*]
```

---

## 9. Usage (quick reference)

```bash
# validate + preview (no write)
python scripts/edit_ops.py dry-run .cuerex/edit-ops.json --project .

# validate + apply (writes project data for update_telop only)
python scripts/edit_ops.py apply .cuerex/edit-ops.json --project .
```

Example input (`.cuerex/edit-ops.json`):

```json
[
  { "id": "op_001", "type": "update_telop", "targetId": "t12",
    "patch": { "template": "red", "animation": "charByChar" },
    "reason": "make it emphatic" },
  { "id": "op_se_001", "type": "add_se", "at": 5.7,
    "src": "se/pop.mp3", "volume": 0.72, "reason": "punctuate the punchline" }
]
```

Output convention: **report on stdout, errors on stderr**. Exit codes:
`0` = success / `1` = validation failed or apply not possible.

---

## 10. Design invariants (summary)

- dry-run has zero side effects; apply writes only the affected files after
  validation passes.
- dry-run and apply share one validation (`plan()`).
- A batch is all-or-nothing (no partial apply).
- Writes are atomic (temp + `os.replace`).
- The render uses project data only; Edit Ops are planning/history.

> See also: [`../ARCHITECTURE.md`](../ARCHITECTURE.md) (contract, all EditOp
> types) / [`../scripts/README.md`](../scripts/README.md) (CLI reference).
