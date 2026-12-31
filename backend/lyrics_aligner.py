"""Vietnamese Word-Level Lyrics Transcription & Forced Alignment using stable-ts / faster-whisper."""

from __future__ import annotations

import logging
import re
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

_MODEL_CACHE: dict[tuple[str, str], Any] = {}


def _detect_device() -> tuple[str, str]:
    """Auto-detect CUDA GPU if available on user's PC, else CPU int8."""
    try:
        import torch  # type: ignore

        if torch.cuda.is_available():
            return "cuda", "float16"
    except Exception:
        pass
    return "cpu", "int8"


def _get_model(model_size: str = "small") -> Any:
    device, compute_type = _detect_device()
    key = (model_size, device)
    if key not in _MODEL_CACHE:
        import stable_whisper  # type: ignore

        logger.info("Loading faster-whisper model '%s' on %s (%s)...", model_size, device, compute_type)
        _MODEL_CACHE[key] = stable_whisper.load_faster_whisper(
            model_size,
            device=device,
            compute_type=compute_type,
        )
    return _MODEL_CACHE[key]


def _normalize_token(token: str) -> str:
    return re.sub(r"[^\w\u00C0-\u1EF9]+", "", token.lower())


def _split_user_lines(lyrics_text: str, max_words_per_line: int = 8) -> list[list[str]]:
    """Parse user-pasted Vietnamese lyrics preserving line breaks & splitting overly long lines."""
    raw_lines = [line.strip() for line in lyrics_text.splitlines() if line.strip()]
    phrases: list[list[str]] = []

    for line in raw_lines:
        # Ignore bracketed section markers like [Verse 1], [Chorus]
        if re.fullmatch(r"\[[^\]]+\]", line):
            continue
        words = [w for w in line.split() if w.strip()]
        if not words:
            continue
        if len(words) <= max_words_per_line:
            phrases.append(words)
        else:
            # Split roughly in half for clean 9:16 vertical readability
            mid = (len(words) + 1) // 2
            phrases.append(words[:mid])
            phrases.append(words[mid:])

    return phrases


def _map_aligned_words_to_user_lines(
    aligned_words: list[dict[str, Any]],
    user_lines: list[list[str]],
    duration: float,
) -> list[dict[str, Any]]:
    """Map word-level timestamps back onto user's exact Vietnamese phrases."""
    total_user_words = sum(len(line) for line in user_lines)
    if total_user_words == 0:
        return []

    phrases: list[dict[str, Any]] = []
    word_cursor = 0
    n_aligned = len(aligned_words)

    for p_idx, line_words in enumerate(user_lines):
        phrase_word_objs: list[dict[str, Any]] = []
        for w_text in line_words:
            if word_cursor < n_aligned:
                aw = aligned_words[word_cursor]
                start_t = float(aw["start"])
                end_t = float(aw["end"])
                word_cursor += 1
            else:
                prev_end = phrase_word_objs[-1]["end"] if phrase_word_objs else (
                    phrases[-1]["end"] if phrases else 0.0
                )
                start_t = min(prev_end + 0.05, max(0.0, duration - 0.3))
                end_t = min(start_t + 0.35, duration)

            if end_t <= start_t:
                end_t = min(start_t + 0.18, duration)

            phrase_word_objs.append(
                {
                    "word": w_text,
                    "start": round(start_t, 3),
                    "end": round(end_t, 3),
                }
            )

        if phrase_word_objs:
            phrases.append(
                {
                    "id": p_idx,
                    "text": " ".join(w["word"] for w in phrase_word_objs),
                    "start": phrase_word_objs[0]["start"],
                    "end": phrase_word_objs[-1]["end"],
                    "words": phrase_word_objs,
                }
            )

    return phrases


def _distribute_lyrics_fallback(
    lyrics_text: str,
    duration: float,
    beats: list[float],
) -> list[dict[str, Any]]:
    """Fast beat-synced fallback timing when Whisper is skipped or unavailable."""
    user_lines = _split_user_lines(lyrics_text)
    if not user_lines:
        return []

    # Leave small intro/outro margin
    start_pad = min(0.8, duration * 0.06)
    end_pad = min(0.8, duration * 0.06)
    usable_start = start_pad
    usable_end = max(start_pad + 1.0, duration - end_pad)
    usable_dur = usable_end - usable_start

    total_words = sum(len(line) for line in user_lines)
    phrases: list[dict[str, Any]] = []
    cursor_time = usable_start

    for p_idx, line_words in enumerate(user_lines):
        # Allocate proportional time with a small breath gap between phrases
        share = (len(line_words) / max(total_words, 1)) * usable_dur
        phrase_start = cursor_time
        # Snap phrase start to nearest beat within 0.25s if available
        if beats:
            nearest = min(beats, key=lambda b: abs(b - phrase_start))
            if abs(nearest - phrase_start) <= 0.25 and nearest >= (phrases[-1]["end"] if phrases else 0.0):
                phrase_start = nearest

        phrase_dur = max(0.8, share * 0.90)
        phrase_end = min(usable_end, phrase_start + phrase_dur)
        word_step = (phrase_end - phrase_start) / max(len(line_words), 1)

        word_objs = []
        for w_idx, w_text in enumerate(line_words):
            ws = phrase_start + w_idx * word_step
            we = ws + word_step * 0.92
            word_objs.append(
                {
                    "word": w_text,
                    "start": round(ws, 3),
                    "end": round(min(we, duration), 3),
                }
            )

        phrases.append(
            {
                "id": p_idx,
                "text": " ".join(line_words),
                "start": word_objs[0]["start"],
                "end": word_objs[-1]["end"],
                "words": word_objs,
            }
        )
        cursor_time = min(usable_end, cursor_time + share)

    return phrases


def _segments_to_phrases(result: Any, max_words_per_phrase: int = 7) -> list[dict[str, Any]]:
    """Convert stable-ts WhisperResult segments into clean vertical-video phrases."""
    phrases: list[dict[str, Any]] = []
    p_idx = 0

    for seg in result.segments:
        raw_words = [
            {
                "word": w.word.strip(),
                "start": round(float(w.start), 3),
                "end": round(float(w.end), 3),
            }
            for w in (seg.words or [])
            if w.word and w.word.strip()
        ]
        if not raw_words:
            text = (seg.text or "").strip()
            if text:
                phrases.append(
                    {
                        "id": p_idx,
                        "text": text,
                        "start": round(float(seg.start), 3),
                        "end": round(float(seg.end), 3),
                        "words": [
                            {
                                "word": text,
                                "start": round(float(seg.start), 3),
                                "end": round(float(seg.end), 3),
                            }
                        ],
                    }
                )
                p_idx += 1
            continue

        for i in range(0, len(raw_words), max_words_per_phrase):
            chunk = raw_words[i : i + max_words_per_phrase]
            phrases.append(
                {
                    "id": p_idx,
                    "text": " ".join(w["word"] for w in chunk),
                    "start": chunk[0]["start"],
                    "end": chunk[-1]["end"],
                    "words": chunk,
                }
            )
            p_idx += 1

    return phrases


def extract_or_align_lyrics(
    wav_path: Path,
    duration: float,
    beats: list[float],
    lyrics_text: str | None = None,
    model_size: str = "small",
    skip_whisper: bool = False,
) -> tuple[list[dict[str, Any]], str]:
    """Return (phrases, alignment_mode).

    Modes:
    - 'forced_alignment': User supplied Vietnamese lyrics, aligned word-by-word via stable-ts
    - 'auto_transcribe': Auto-transcribed Vietnamese via stable-ts (faster-whisper)
    - 'beat_fallback': Fast beat-distributed alignment (when skip_whisper=True or model fails)
    """
    has_lyrics = bool(lyrics_text and lyrics_text.strip())

    if skip_whisper:
        if has_lyrics:
            return _distribute_lyrics_fallback(lyrics_text or "", duration, beats), "beat_fallback"
        return [], "none"

    try:
        import librosa
        import numpy as np

        model = _get_model(model_size=model_size)
        audio_16k, _ = librosa.load(str(wav_path), sr=16000, mono=True)
        audio_16k = np.asarray(audio_16k, dtype=np.float32)

        if has_lyrics:
            user_lines = _split_user_lines(lyrics_text or "")
            flat_text = "\n".join(" ".join(line) for line in user_lines)
            result = model.align(audio_16k, flat_text, language="vi")
            aligned_words = [
                {
                    "word": w.word.strip(),
                    "start": float(w.start),
                    "end": float(w.end),
                }
                for seg in result.segments
                for w in (seg.words or [])
                if w.word and w.word.strip()
            ]
            if aligned_words:
                phrases = _map_aligned_words_to_user_lines(aligned_words, user_lines, duration)
                return phrases, "forced_alignment"
            logger.warning("Forced alignment returned empty words; falling back to beat distribution.")
            return _distribute_lyrics_fallback(lyrics_text or "", duration, beats), "beat_fallback"
        else:
            result = model.transcribe(
                audio_16k,
                language="vi",
                word_timestamps=True,
                vad=False,
            )
            return _segments_to_phrases(result), "auto_transcribe"
    except Exception as exc:
        logger.exception("Whisper alignment/transcription failed: %s", exc)
        if has_lyrics:
            return _distribute_lyrics_fallback(lyrics_text or "", duration, beats), "beat_fallback"
        return [], "error_fallback"
