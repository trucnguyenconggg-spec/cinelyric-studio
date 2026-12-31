"""Editorial Cinematic Kinetic Typography Pipeline (Cổ Phong Hiện Đại 9:16).

- Trims audio cleanly at MAX_DURATION (24.5s) to cut TikTok outro
- Applies clean studio mastering + smooth 1.5s audio fade-out (AAC 192kbps)
- Extracts 30Hz dual-band audio-reactive envelopes (sub-bass & vocal amplitude)
- Runs stable-ts Forced Alignment on exact Vietnamese lyrics
- Outputs human-editable `lyrics.json` with balanced 2-line wraps, hero words, and Ink-Wash theme moods
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import librosa
import numpy as np

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE = PROJECT_ROOT / "workspace" / "drive_job" / "source.mp4"
OUT_DIR = PROJECT_ROOT / "workspace" / "editorial"
LYRICS_JSON_PATH = PROJECT_ROOT / "lyrics.json"

# Clean configurable metadata (NEVER derived from raw hash filename)
SONG_TITLE = "TRĂNG THANH SÔNG YÊN"
ARTIST_NAME = "CỔ PHONG HIỆN ĐẠI"

MAX_DURATION_SEC = 24.5
FADE_OUT_SEC = 1.5

# Exact 6 Vietnamese lyric lines with curated Hero Words & balanced 2-line editorial wraps (3-5 words/line)
EDITORIAL_LYRICS_SPEC: list[dict[str, Any]] = [
    {
        "id": 1,
        "text": "Trăng thanh soi bóng sông yên ắng",
        "lines": ["Trăng thanh soi bóng", "sông yên ắng"],
        "hero_phrases": ["Trăng thanh"],
        "theme": "midnight_ink",
    },
    {
        "id": 2,
        "text": "Tiếng ru ai hờn vờn tóc mây",
        "lines": ["Tiếng ru ai hờn", "vờn tóc mây"],
        "hero_phrases": ["tóc mây"],
        "theme": "midnight_ink",
    },
    {
        "id": 3,
        "text": "Em về lại đây ôm trời mây",
        "lines": ["Em về lại đây", "ôm trời mây"],
        "hero_phrases": ["trời mây"],
        "theme": "mist_light",
    },
    {
        "id": 4,
        "text": "Duyên này cung phụng chốn nhân thế",
        "lines": ["Duyên này cung phụng", "chốn nhân thế"],
        "hero_phrases": ["nhân thế"],
        "theme": "mist_light",
    },
    {
        "id": 5,
        "text": "Để lòng quyến luyến dù trăm bề",
        "lines": ["Để lòng quyến luyến", "dù trăm bề"],
        "hero_phrases": ["quyến luyến"],
        "theme": "midnight_ink",
    },
    {
        "id": 6,
        "text": "Ngàn năm vẫn còn kể...",
        "lines": ["Ngàn năm", "vẫn còn kể..."],
        "hero_phrases": ["Ngàn năm"],
        "theme": "midnight_ink",
    },
]


def probe_duration(path: Path) -> float:
    cmd = [
        "ffprobe", "-v", "quiet", "-print_format", "json",
        "-show_format", str(path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return float(json.loads(proc.stdout)["format"]["duration"])


def prepare_editorial_audio(source_path: Path, out_dir: Path) -> tuple[Path, Path, float]:
    """Trim at 24.5s max, master cleanly, and apply smooth 1.5s fade-out."""
    out_dir.mkdir(parents=True, exist_ok=True)
    raw_dur = probe_duration(source_path)
    target_dur = round(min(raw_dur, MAX_DURATION_SEC), 3)
    fade_start = max(0.0, round(target_dur - FADE_OUT_SEC, 3))

    af = ",".join([
        "highpass=f=30",
        "equalizer=f=65:t=q:w=1.1:g=2.2",
        "equalizer=f=260:t=q:w=1.3:g=-1.2",
        "treble=g=1.8:f=9000:w=0.6",
        "extrastereo=m=1.18",
        "alimiter=limit=0.95:attack=5:release=50",
        "loudnorm=I=-14:TP=-1.0:LRA=11",
        f"afade=t=out:st={fade_start}:d={FADE_OUT_SEC}:curve=qsin",
        "aresample=48000",
    ])

    wav_path = out_dir / "audio_master.wav"
    m4a_path = out_dir / "audio_master.m4a"

    subprocess.run([
        "ffmpeg", "-y", "-i", str(source_path), "-vn",
        "-t", str(target_dur),
        "-af", af,
        "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le",
        str(wav_path),
    ], check=True, capture_output=True, text=True)

    subprocess.run([
        "ffmpeg", "-y", "-i", str(wav_path),
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
        str(m4a_path),
    ], check=True, capture_output=True, text=True)

    final_dur = round(probe_duration(wav_path), 3)
    return wav_path, m4a_path, final_dur


def extract_audio_reactive_envelopes(wav_path: Path, sample_rate_hz: int = 30) -> dict[str, Any]:
    """Compute 30Hz normalized sub-bass (40-160Hz) and vocal (250-3500Hz) envelopes."""
    y, sr = librosa.load(str(wav_path), sr=22050, mono=True)
    dur = float(librosa.get_duration(y=y, sr=sr))
    n_fft = 2048
    hop = 512
    S = np.abs(librosa.stft(y, n_fft=n_fft, hop_length=hop))
    freqs = librosa.fft_frequencies(sr=sr, n_fft=n_fft)
    times = librosa.frames_to_time(np.arange(S.shape[1]), sr=sr, hop_length=hop)

    bass_mask = (freqs >= 40) & (freqs <= 160)
    vocal_mask = (freqs >= 250) & (freqs <= 3500)

    bass_raw = np.mean(S[bass_mask, :], axis=0)
    vocal_raw = np.mean(S[vocal_mask, :], axis=0)

    def normalize_and_resample(arr: np.ndarray) -> list[float]:
        # Smooth with 5-frame moving average for silky non-jittery pulse
        kernel = np.ones(5) / 5.0
        sm = np.convolve(arr, kernel, mode="same")
        p10, p95 = np.percentile(sm, 10), np.percentile(sm, 95)
        norm = np.clip((sm - p10) / max(p95 - p10, 1e-6), 0.0, 1.0)
        grid = np.arange(0.0, dur, 1.0 / sample_rate_hz)
        interp = np.interp(grid, times, norm) if len(times) > 1 else np.zeros_like(grid)
        return [round(float(v), 3) for v in interp]

    return {
        "sample_rate_hz": sample_rate_hz,
        "bass": normalize_and_resample(bass_raw),
        "vocal": normalize_and_resample(vocal_raw),
    }


def _find_hero_word_indices(words: list[str], hero_phrases: list[str]) -> list[int]:
    indices: set[int] = set()
    lower_words = [w.strip(".,!?;:\"'()[]…").lower() for w in words]
    for phrase in hero_phrases:
        p_tokens = [t.strip(".,!?;:\"'()[]…").lower() for t in phrase.split()]
        plen = len(p_tokens)
        for i in range(len(lower_words) - plen + 1):
            if lower_words[i : i + plen] == p_tokens:
                for k in range(i, i + plen):
                    indices.add(k)
    return sorted(indices)


def align_editorial_lyrics(wav_path: Path, duration: float) -> list[dict[str, Any]]:
    """Run stable-ts Forced Alignment on exact 6 Vietnamese lines; fallback cleanly if alignment collapses."""
    import stable_whisper  # type: ignore

    audio_16k, _ = librosa.load(str(wav_path), sr=16000, mono=True)
    audio_16k = np.asarray(audio_16k, dtype=np.float32)

    flat_text = "\n".join(item["text"] for item in EDITORIAL_LYRICS_SPEC)
    aligned_words: list[dict[str, float]] = []

    try:
        model = stable_whisper.load_faster_whisper("small", device="cpu", compute_type="int8")
        result = model.align(audio_16k, flat_text, language="vi", vad=False)
        for seg in result.segments:
            for w in (seg.words or []):
                if w.word and w.word.strip():
                    aligned_words.append({
                        "word": w.word.strip(),
                        "start": round(float(w.start), 3),
                        "end": round(float(w.end), 3),
                    })
    except Exception as exc:
        print(f"[WARN] Forced alignment fallback triggered: {exc}")

    total_expected = sum(len(item["text"].split()) for item in EDITORIAL_LYRICS_SPEC)
    # Verify alignment spread looks healthy (not collapsed to 0s)
    usable_alignment = (
        len(aligned_words) >= int(total_expected * 0.85)
        and (aligned_words[-1]["end"] - aligned_words[0]["start"]) >= duration * 0.45
    )

    cues: list[dict[str, Any]] = []
    if usable_alignment:
        cursor = 0
        for item in EDITORIAL_LYRICS_SPEC:
            words_list = item["text"].split()
            word_objs = []
            for w_text in words_list:
                if cursor < len(aligned_words):
                    aw = aligned_words[cursor]
                    ws = aw["start"]
                    we = max(aw["end"], ws + 0.14)
                    cursor += 1
                else:
                    prev_e = word_objs[-1]["end"] if word_objs else (cues[-1]["end"] if cues else 0.5)
                    ws = min(prev_e + 0.05, duration - 0.3)
                    we = min(ws + 0.28, duration)
                word_objs.append({"word": w_text, "start": round(ws, 3), "end": round(we, 3)})

            cues.append({
                "id": item["id"],
                "text": item["text"],
                "lines": item["lines"],
                "hero_phrases": item["hero_phrases"],
                "hero_indices": _find_hero_word_indices(words_list, item["hero_phrases"]),
                "theme": item["theme"],
                "start": word_objs[0]["start"],
                "end": word_objs[-1]["end"],
                "words": word_objs,
            })
        # Sanitize any collapsed line (< 1.4s) or overlap so every phrase breathes cleanly
        for i in range(len(cues)):
            if i > 0 and cues[i]["start"] < cues[i - 1]["end"] + 0.08:
                mid = round((cues[i - 1]["end"] + cues[i]["start"]) * 0.5, 3)
                cues[i - 1]["end"] = mid
                cues[i]["start"] = round(mid + 0.06, 3)
        for i in range(len(cues) - 1):
            dur_i = cues[i]["end"] - cues[i]["start"]
            dur_next = cues[i + 1]["end"] - cues[i + 1]["start"]
            if dur_i < 1.5 and dur_next > 3.4:
                span_start = cues[i]["start"]
                span_end = cues[i + 1]["end"]
                split_pt = round(span_start + (span_end - span_start) * 0.48, 3)
                cues[i]["end"] = split_pt
                cues[i + 1]["start"] = round(split_pt + 0.12, 3)
        print("[OK] Forced Alignment succeeded & sanitized cleanly!")
    else:
        print("[INFO] Using clean musical phrasing distribution across track duration...")
        start_t = 0.65
        end_t = max(start_t + 3.0, duration - 1.35)
        usable = end_t - start_t
        n = len(EDITORIAL_LYRICS_SPEC)
        slot = usable / n

        for idx, item in enumerate(EDITORIAL_LYRICS_SPEC):
            words_list = item["text"].split()
            p_start = round(start_t + idx * slot, 3)
            p_end = round(min(end_t, p_start + slot * 0.88), 3)
            w_step = (p_end - p_start) / max(1, len(words_list))
            word_objs = [
                {
                    "word": w,
                    "start": round(p_start + wi * w_step, 3),
                    "end": round(p_start + (wi + 0.9) * w_step, 3),
                }
                for wi, w in enumerate(words_list)
            ]
            cues.append({
                "id": item["id"],
                "text": item["text"],
                "lines": item["lines"],
                "hero_phrases": item["hero_phrases"],
                "hero_indices": _find_hero_word_indices(words_list, item["hero_phrases"]),
                "theme": item["theme"],
                "start": p_start,
                "end": p_end,
                "words": word_objs,
            })

    return cues


def main() -> None:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    if not src.exists():
        raise FileNotFoundError(f"Source audio not found: {src}")

    print(f"1) Preparing audio from {src.name} (trim <= {MAX_DURATION_SEC}s + {FADE_OUT_SEC}s fade-out)...")
    wav_path, m4a_path, duration = prepare_editorial_audio(src, OUT_DIR)
    print(f"   Mastered audio: {duration}s -> {m4a_path.name}")

    print("2) Extracting 30Hz bass & vocal audio-reactive envelopes...")
    envelopes = extract_audio_reactive_envelopes(wav_path, sample_rate_hz=30)

    print("3) Running Forced Alignment for 6 exact Vietnamese lyric lines...")
    cues = align_editorial_lyrics(wav_path, duration)
    for c in cues:
        print(f"   Câu {c['id']} [{c['start']:5.2f}s - {c['end']:5.2f}s] ({c['theme']}): {c['lines']} | Hero={c['hero_phrases']}")

    # 1. Clean human-editable lyrics.json at project root
    lyrics_doc = {
        "song_title": SONG_TITLE,
        "artist_name": ARTIST_NAME,
        "duration": duration,
        "fps": 30,
        "width": 1080,
        "height": 1920,
        "cues": cues,
    }
    LYRICS_JSON_PATH.write_text(json.dumps(lyrics_doc, ensure_ascii=False, indent=2), encoding="utf-8")

    # 2. Full Remotion render props (referencing local staticFile audio copied to remotion/public/)
    public_audio_dir = PROJECT_ROOT / "remotion" / "public" / "editorial"
    public_audio_dir.mkdir(parents=True, exist_ok=True)
    import shutil
    shutil.copy2(m4a_path, public_audio_dir / "audio_master.m4a")

    public_fonts_dir = PROJECT_ROOT / "remotion" / "public" / "fonts"
    public_fonts_dir.mkdir(parents=True, exist_ok=True)
    for f in (PROJECT_ROOT / "assets" / "fonts").glob("*.ttf"):
        shutil.copy2(f, public_fonts_dir / f.name)

    render_props = {
        "config": {
            **lyrics_doc,
            "audioFile": "editorial/audio_master.m4a",
            "audioReactive": envelopes,
            "debugSafeZone": False,
        }
    }
    (OUT_DIR / "editorial_props.json").write_text(json.dumps(render_props, ensure_ascii=False), encoding="utf-8")
    print(f"4) Saved {LYRICS_JSON_PATH} and {OUT_DIR / 'editorial_props.json'}!")


if __name__ == "__main__":
    main()
