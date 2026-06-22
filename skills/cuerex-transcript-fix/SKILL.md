---
name: cuerex-transcript-fix
description: Use when the user wants to clean up or fix typos in a Cuerex transcript, correct misheard proper nouns/homophones, or after /cuerex-transcribe. Runs a dictionary pass then an LLM pass, and grows the reusable typo_dict.json asset. Triggers on "fix the transcript", "correct the typos", "clean the transcript".
---

# cuerex-transcript-fix

## Purpose
Correct transcription errors in two stages and produce `transcript_fixed.json`.
The system is intentionally two-stage:

- **Stage 1 — dictionary pass (deterministic, script).** `fix_transcript.py`
  applies the known `wrong -> right` mappings in `typo_dict.json`. Fast,
  repeatable, free, and consistent across projects.
- **Stage 2 — LLM pass (contextual, Claude).** Claude reads the result and
  catches context-dependent errors the dictionary cannot: homophones, proper
  nouns, and product names that depend on surrounding meaning.

The new LLM-found corrections are then **learned back into `typo_dict.json`**, so
the dictionary is a living asset that grows project over project and makes future
Stage-1 passes catch more on their own.

## Inputs
- `transcript.json`.
- `typo_dict.json` (`{ "クロードコード": "ClaudeCode", "ヘイジェン": "Heygen" }`).
- `${CLAUDE_PLUGIN_ROOT}/scripts/fix_transcript.py`.

## Steps
1. **Stage 1 — dictionary pass:**
   ```bash
   python "${CLAUDE_PLUGIN_ROOT}/scripts/fix_transcript.py" \
     --input transcript.json \
     --dict typo_dict.json \
     --output transcript_fixed.json \
     --log transcript_corrections.json
   ```
   This writes `transcript_fixed.json` and appends each applied fix to
   `transcript_corrections.json` (`source: "dict"`), per:
   ```ts
   interface Correction { from: string; to: string; reason: string; source: "dict" | "llm"; at: string }
   type CorrectionLog = Correction[]
   ```

2. **Stage 2 — LLM pass (Claude, no script).** Read `transcript_fixed.json`.
   Scan every segment's `text` for residual errors that the dictionary missed:
   - Homophones wrong for the context (e.g. 異性/移籍, 効果/硬貨).
   - Misheard proper nouns, brand/product names, technical terms.
   - Obvious word-boundary or particle mistakes that change meaning.
   Do NOT rephrase correct speech — only fix genuine recognition errors.
   Emit a file `corrections_to_add.json` containing ONLY the new fixes as a
   `wrong -> right` map suitable for learning:
   ```jsonc
   {
     "移籍性": "異性",
     "ヘイゲン": "Heygen"
   }
   ```

3. **Learn the new corrections into the dictionary:**
   ```bash
   python "${CLAUDE_PLUGIN_ROOT}/scripts/fix_transcript.py" \
     --learn corrections_to_add.json \
     --dict typo_dict.json
   ```
   This merges the new pairs into `typo_dict.json` (the growing asset).

4. **Re-apply** so the new entries are reflected in the output and logged with
   `source: "llm"`:
   ```bash
   python "${CLAUDE_PLUGIN_ROOT}/scripts/fix_transcript.py" \
     --input transcript.json \
     --dict typo_dict.json \
     --output transcript_fixed.json \
     --log transcript_corrections.json
   ```

5. Spot-check `transcript_fixed.json` and summarize the corrections made.

## Output
- `transcript_fixed.json` (same `Transcript` shape, times unchanged in source seconds).
- Updated `typo_dict.json` (grown with new pairs).
- `transcript_corrections.json` (full correction history).

## Next step
Run `/cuerex-cut` to select which source regions to keep.
