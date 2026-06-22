#!/usr/bin/env python3
"""Detect speech / silence intervals with Silero VAD.

Audio is extracted from the input (video or audio) to 16 kHz mono WAV via
ffmpeg, then Silero VAD produces speech timestamps. Output JSON:

    {
      "duration": float,
      "speech":  [{"start": s, "end": s}, ...],
      "silence": [{"start": s, "end": s}, ...]
    }

All times are seconds (source-video time).

Usage:
    python detect_vad.py --input public/source/input.mp4 --out vad.json \\
        [--threshold 0.5] [--min-silence 0.4]
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile

SAMPLE_RATE = 16000


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def die(msg: str, code: int = 1) -> "None":
    log(f"error: {msg}")
    sys.exit(code)


def ensure_ffmpeg() -> None:
    from shutil import which

    if which("ffmpeg") is None:
        die(
            "ffmpeg not found on PATH. Install it:\n"
            "    macOS:  brew install ffmpeg\n"
            "    Debian: sudo apt-get install ffmpeg"
        )


def extract_wav(input_path: str, wav_path: str) -> None:
    """Extract 16 kHz mono PCM WAV from any media file via ffmpeg."""
    log(f"[ffmpeg] extracting 16kHz mono wav from {input_path}")
    cmd = [
        "ffmpeg", "-y", "-i", input_path,
        "-ac", "1", "-ar", str(SAMPLE_RATE),
        "-vn", "-f", "wav", wav_path,
    ]
    try:
        subprocess.run(cmd, check=True, capture_output=True)
    except subprocess.CalledProcessError as exc:
        stderr = exc.stderr.decode("utf-8", "replace") if exc.stderr else ""
        die(f"ffmpeg failed extracting audio:\n{stderr}")


def load_silero():
    """Return (model, get_speech_timestamps, read_audio).

    Prefers the standalone silero-vad pip package; falls back to torch.hub.
    """
    try:
        import torch  # noqa: F401
    except ImportError:
        die(
            "torch is not installed (required for Silero VAD). Run:\n"
            "    pip install -r requirements.txt\n"
            "or: pip install torch torchaudio"
        )

    # Preferred: pip package `silero-vad`.
    try:
        from silero_vad import load_silero_vad, get_speech_timestamps, read_audio

        log("[silero] loaded via silero-vad package")
        model = load_silero_vad()
        return model, get_speech_timestamps, read_audio
    except ImportError:
        pass

    # Fallback: torch.hub.
    import torch

    log("[silero] loading via torch.hub 'snakers4/silero-vad'")
    try:
        model, utils = torch.hub.load(
            repo_or_dir="snakers4/silero-vad",
            model="silero_vad",
            trust_repo=True,
        )
    except Exception as exc:  # noqa: BLE001
        die(
            f"failed to load Silero VAD via torch.hub: {exc}\n"
            "Either install the 'silero-vad' pip package or ensure network "
            "access for torch.hub on first run."
        )
    get_speech_timestamps = utils[0]
    read_audio = utils[2]
    return model, get_speech_timestamps, read_audio


def wav_duration(wav_path: str, n_samples_fallback: int) -> float:
    try:
        import soundfile as sf

        info = sf.info(wav_path)
        return float(info.frames) / float(info.samplerate)
    except Exception:  # noqa: BLE001
        return n_samples_fallback / float(SAMPLE_RATE)


def invert_intervals(speech: list[dict], duration: float) -> list[dict]:
    """Compute silence intervals as the complement of speech within [0, duration]."""
    silence: list[dict] = []
    cursor = 0.0
    for seg in speech:
        if seg["start"] > cursor:
            silence.append({"start": round(cursor, 3), "end": round(seg["start"], 3)})
        cursor = max(cursor, seg["end"])
    if cursor < duration:
        silence.append({"start": round(cursor, 3), "end": round(duration, 3)})
    return silence


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="Detect speech/silence intervals with Silero VAD.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument("--input", required=True, help="Input video/audio file.")
    p.add_argument("--out", required=True, help="Output vad.json path.")
    p.add_argument("--threshold", type=float, default=0.5, help="Speech probability threshold (0..1).")
    p.add_argument(
        "--min-silence",
        type=float,
        default=0.4,
        help="Minimum silence (seconds) to split speech segments.",
    )
    p.add_argument(
        "--min-speech",
        type=float,
        default=0.25,
        help="Minimum speech duration (seconds) to keep a segment.",
    )
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)

    if not os.path.isfile(args.input):
        die(f"input file not found: {args.input}")

    ensure_ffmpeg()
    model, get_speech_timestamps, read_audio = load_silero()

    with tempfile.TemporaryDirectory() as tmp:
        wav_path = os.path.join(tmp, "audio16k.wav")
        extract_wav(args.input, wav_path)

        log("[silero] reading audio")
        wav = read_audio(wav_path, sampling_rate=SAMPLE_RATE)
        n_samples = int(getattr(wav, "shape", [len(wav)])[0]) if hasattr(wav, "shape") else len(wav)
        duration = wav_duration(wav_path, n_samples)

        log("[silero] running VAD")
        ts = get_speech_timestamps(
            wav,
            model,
            sampling_rate=SAMPLE_RATE,
            threshold=args.threshold,
            min_silence_duration_ms=int(args.min_silence * 1000),
            min_speech_duration_ms=int(args.min_speech * 1000),
            return_seconds=True,
        )

    speech = [
        {"start": round(float(seg["start"]), 3), "end": round(float(seg["end"]), 3)}
        for seg in ts
    ]
    silence = invert_intervals(speech, duration)

    result = {
        "duration": round(duration, 3),
        "speech": speech,
        "silence": silence,
    }

    out_dir = os.path.dirname(os.path.abspath(args.out))
    os.makedirs(out_dir, exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)

    log(
        f"[done] wrote {args.out} "
        f"({len(speech)} speech / {len(silence)} silence intervals, {duration:.2f}s)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
