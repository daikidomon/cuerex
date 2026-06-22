#!/usr/bin/env python3
"""Transcribe a video/audio file into Cuerex's transcript.json schema.

Default path uses faster-whisper locally. With --diarize, AssemblyAI is used
to obtain speaker labels; the emitted JSON still matches the Transcript schema
(with an extra per-segment "speaker" field when available).

transcript.json schema (see ARCHITECTURE.md):
    {
      "language": str,
      "duration": float,                 # source-video seconds
      "segments": [
        {
          "id": int,
          "start": float, "end": float,
          "text": str,
          "speaker": str,                # only when diarizing
          "words": [{"word": str, "start": float, "end": float}, ...]
        },
        ...
      ]
    }

Usage:
    python transcribe.py --input public/source/input.mp4 --out transcript.json \\
        --model large-v3 [--lang ja] [--diarize]
"""

from __future__ import annotations

import argparse
import json
import os
import sys


def log(msg: str) -> None:
    """Progress goes to stderr so stdout/--out stays clean."""
    print(msg, file=sys.stderr, flush=True)


def die(msg: str, code: int = 1) -> "None":
    log(f"error: {msg}")
    sys.exit(code)


# --------------------------------------------------------------------------- #
# faster-whisper (local) path
# --------------------------------------------------------------------------- #
def transcribe_whisper(
    input_path: str,
    model_name: str,
    language: str,
    device: str,
    compute_type: str,
) -> dict:
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        die(
            "faster-whisper is not installed. Run:\n"
            "    pip install -r requirements.txt\n"
            "or: pip install faster-whisper"
        )

    log(f"[whisper] loading model '{model_name}' (device={device}, compute={compute_type})")
    try:
        model = WhisperModel(model_name, device=device, compute_type=compute_type)
    except Exception as exc:  # noqa: BLE001
        die(
            f"failed to load Whisper model '{model_name}': {exc}\n"
            "Check the model name (e.g. tiny, base, small, medium, large-v3) "
            "and that ffmpeg is installed."
        )

    log(f"[whisper] transcribing {input_path} ...")
    try:
        segments_iter, info = model.transcribe(
            input_path,
            language=language,
            word_timestamps=True,
            vad_filter=False,
        )
    except Exception as exc:  # noqa: BLE001
        die(f"transcription failed: {exc}")

    segments: list[dict] = []
    duration = float(getattr(info, "duration", 0.0) or 0.0)
    detected_lang = getattr(info, "language", None) or language

    for idx, seg in enumerate(segments_iter):
        words = []
        for w in (getattr(seg, "words", None) or []):
            words.append(
                {
                    "word": w.word,
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                }
            )
        segments.append(
            {
                "id": idx,
                "start": round(float(seg.start), 3),
                "end": round(float(seg.end), 3),
                "text": seg.text.strip(),
                "words": words,
            }
        )
        if seg.end and seg.end > duration:
            duration = float(seg.end)
        log(f"[whisper] segment {idx}: [{seg.start:.2f}-{seg.end:.2f}] {seg.text.strip()[:60]}")

    return {
        "language": detected_lang,
        "duration": round(duration, 3),
        "segments": segments,
    }


# --------------------------------------------------------------------------- #
# AssemblyAI (diarization) path
# --------------------------------------------------------------------------- #
def transcribe_assemblyai(input_path: str, language: str) -> dict:
    try:
        import assemblyai as aai
    except ImportError:
        die(
            "assemblyai is not installed. Run:\n"
            "    pip install -r requirements.txt\n"
            "or: pip install assemblyai"
        )

    api_key = os.environ.get("ASSEMBLYAI_API_KEY")
    if not api_key:
        die("ASSEMBLYAI_API_KEY env var is not set (required for --diarize).")

    aai.settings.api_key = api_key

    log(f"[assemblyai] uploading & transcribing {input_path} with diarization ...")
    config = aai.TranscriptionConfig(
        speaker_labels=True,
        language_code=language,
        punctuate=True,
        format_text=True,
    )
    transcriber = aai.Transcriber()
    try:
        result = transcriber.transcribe(input_path, config=config)
    except Exception as exc:  # noqa: BLE001
        die(f"AssemblyAI request failed: {exc}")

    if result.status == aai.TranscriptStatus.error:
        die(f"AssemblyAI transcription error: {result.error}")

    segments: list[dict] = []
    duration = 0.0

    # Prefer utterances (one per speaker turn); fall back to words/sentences.
    utterances = getattr(result, "utterances", None)
    if utterances:
        for idx, utt in enumerate(utterances):
            start = float(utt.start) / 1000.0
            end = float(utt.end) / 1000.0
            words = [
                {
                    "word": w.text,
                    "start": round(float(w.start) / 1000.0, 3),
                    "end": round(float(w.end) / 1000.0, 3),
                }
                for w in (getattr(utt, "words", None) or [])
            ]
            segments.append(
                {
                    "id": idx,
                    "start": round(start, 3),
                    "end": round(end, 3),
                    "text": (utt.text or "").strip(),
                    "speaker": str(getattr(utt, "speaker", "") or ""),
                    "words": words,
                }
            )
            duration = max(duration, end)
            log(f"[assemblyai] utt {idx} (spk {utt.speaker}): {(utt.text or '')[:60]}")
    else:
        # No diarized utterances returned; emit a single segment from words.
        words = [
            {
                "word": w.text,
                "start": round(float(w.start) / 1000.0, 3),
                "end": round(float(w.end) / 1000.0, 3),
            }
            for w in (getattr(result, "words", None) or [])
        ]
        if words:
            duration = words[-1]["end"]
        segments.append(
            {
                "id": 0,
                "start": words[0]["start"] if words else 0.0,
                "end": duration,
                "text": (result.text or "").strip(),
                "words": words,
            }
        )

    lang = getattr(result, "language_code", None) or language
    return {
        "language": lang,
        "duration": round(duration, 3),
        "segments": segments,
    }


# --------------------------------------------------------------------------- #
# CLI
# --------------------------------------------------------------------------- #
def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Transcribe video/audio into Cuerex transcript.json.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument("--input", required=True, help="Input video/audio file (e.g. public/source/input.mp4).")
    p.add_argument("--out", required=True, help="Output transcript.json path.")
    p.add_argument("--model", default="large-v3", help="faster-whisper model name.")
    p.add_argument("--lang", default="ja", help="Language code (default ja).")
    p.add_argument("--device", default="auto", choices=["auto", "cpu", "cuda"], help="Inference device.")
    p.add_argument(
        "--compute-type",
        default="auto",
        help="faster-whisper compute_type (auto, int8, int8_float16, float16, float32).",
    )
    p.add_argument("--diarize", action="store_true", help="Use AssemblyAI for speaker labels.")
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)

    if not os.path.isfile(args.input):
        die(f"input file not found: {args.input}")

    if args.diarize:
        transcript = transcribe_assemblyai(args.input, args.lang)
    else:
        transcript = transcribe_whisper(
            args.input,
            args.model,
            args.lang,
            args.device,
            args.compute_type,
        )

    out_dir = os.path.dirname(os.path.abspath(args.out))
    os.makedirs(out_dir, exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(transcript, f, ensure_ascii=False, indent=2)

    log(
        f"[done] wrote {args.out} "
        f"({len(transcript['segments'])} segments, {transcript['duration']:.2f}s)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
