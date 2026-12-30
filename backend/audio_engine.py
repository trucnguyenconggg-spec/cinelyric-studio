"""Audio Enhancement & Mastering Engine using FFmpeg.

Supports 4 presets tailored for Dark Cold Cinematic 9:16 music videos:
1. clean_master     - Subtle treble clarity + firm sub-bass + limiter + -14 LUFS
2. cinematic_reverb - Wide stereo + warm bass + spacious reverb + -14 LUFS
3. slowed_reverb    - 0.88x-0.92x pitch/tempo slow-down + cinematic reverb + -14 LUFS
4. deep_bass        - Punchy 60-100Hz boost with mud-cut & anti-clip limiter + -14 LUFS
"""

from __future__ import annotations

import json
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

AudioPreset = Literal["clean_master", "cinematic_reverb", "slowed_reverb", "deep_bass"]

PRESET_LABELS: dict[str, str] = {
    "clean_master": "Original + Clean Master (-14 LUFS)",
    "cinematic_reverb": "Cinematic Reverb (Vibe sâu lắng)",
    "slowed_reverb": "Slowed + Reverb (0.90x điện ảnh)",
    "deep_bass": "Deep Bass Boost (60Hz–100Hz)",
}


@dataclass
class AudioProcessResult:
    wav_path: Path
    mp3_path: Path
    duration: float
    sample_rate: int
    preset: AudioPreset
    speed_factor: float


def probe_audio(audio_path: Path) -> tuple[float, int]:
    """Return (duration_seconds, sample_rate) using ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(audio_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=True)
    info = json.loads(proc.stdout)

    duration = float(info.get("format", {}).get("duration", 0.0))
    sample_rate = 44100
    for stream in info.get("streams", []):
        if stream.get("codec_type") == "audio":
            if stream.get("sample_rate"):
                sample_rate = int(stream["sample_rate"])
            if duration <= 0 and stream.get("duration"):
                duration = float(stream["duration"])
            break

    return duration, sample_rate


def build_filter_chain(
    preset: AudioPreset,
    input_sample_rate: int,
    slowed_speed: float = 0.90,
) -> tuple[str, float]:
    """Build the FFmpeg audio filtergraph for the chosen preset."""
    speed = max(0.88, min(0.92, float(slowed_speed)))
    target_sr = 48000

    if preset == "clean_master":
        filters = [
            "highpass=f=28",
            "equalizer=f=55:t=q:w=1.1:g=2.0",
            "equalizer=f=280:t=q:w=1.3:g=-1.0",
            "treble=g=2.2:f=8500:w=0.6",
            "alimiter=limit=0.95:attack=5:release=50",
            "loudnorm=I=-14:TP=-1.0:LRA=11",
            f"aresample={target_sr}",
        ]
        return ",".join(filters), 1.0

    if preset == "cinematic_reverb":
        filters = [
            "highpass=f=30",
            "bass=g=2.6:f=88:w=0.7",
            "extrastereo=m=1.28",
            "aecho=0.82:0.86:52|108|172:0.30|0.20|0.12",
            "treble=g=1.4:f=9500:w=0.6",
            "alimiter=limit=0.94:attack=5:release=60",
            "loudnorm=I=-14:TP=-1.0:LRA=11",
            f"aresample={target_sr}",
        ]
        return ",".join(filters), 1.0

    if preset == "slowed_reverb":
        # Authentic vinyl/tape slow-down (tempo + subtle pitch drop)
        new_rate = max(8000, int(round(input_sample_rate * speed)))
        filters = [
            f"asetrate={new_rate}",
            f"aresample={target_sr}",
            "highpass=f=28",
            "bass=g=2.4:f=80:w=0.7",
            "extrastereo=m=1.32",
            "aecho=0.80:0.88:62|132|210:0.38|0.26|0.15",
            "lowpass=f=13800",
            "alimiter=limit=0.94:attack=5:release=65",
            "loudnorm=I=-14:TP=-1.0:LRA=11",
        ]
        return ",".join(filters), speed

    if preset == "deep_bass":
        filters = [
            "highpass=f=30",
            "equalizer=f=62:t=q:w=1.0:g=5.5",
            "equalizer=f=92:t=q:w=1.2:g=3.5",
            "equalizer=f=240:t=q:w=1.4:g=-2.2",
            "treble=g=1.6:f=9000:w=0.6",
            "alimiter=limit=0.92:attack=3:release=40:level=disabled",
            "loudnorm=I=-14:TP=-1.0:LRA=10",
            f"aresample={target_sr}",
        ]
        return ",".join(filters), 1.0

    raise ValueError(f"Unsupported audio preset: {preset}")


def process_audio(
    input_path: Path,
    output_dir: Path,
    preset: AudioPreset = "clean_master",
    slowed_speed: float = 0.90,
) -> AudioProcessResult:
    """Apply mastering preset and export mastered.wav + mastered.mp3."""
    output_dir.mkdir(parents=True, exist_ok=True)
    _, input_sr = probe_audio(input_path)

    filter_chain, effective_speed = build_filter_chain(
        preset=preset,
        input_sample_rate=input_sr,
        slowed_speed=slowed_speed,
    )

    wav_path = output_dir / "mastered.wav"
    mp3_path = output_dir / "mastered.mp3"

    # 1. Render lossless 48kHz stereo WAV for librosa & stable-ts
    cmd_wav = [
        "ffmpeg",
        "-y",
        "-i",
        str(input_path),
        "-vn",
        "-af",
        filter_chain,
        "-ac",
        "2",
        "-ar",
        "48000",
        "-c:a",
        "pcm_s16le",
        str(wav_path),
    ]
    subprocess.run(cmd_wav, capture_output=True, text=True, check=True)

    # 2. Encode crisp 320k MP3 for lightweight browser preview & Remotion render
    cmd_mp3 = [
        "ffmpeg",
        "-y",
        "-i",
        str(wav_path),
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "320k",
        str(mp3_path),
    ]
    subprocess.run(cmd_mp3, capture_output=True, text=True, check=True)

    final_duration, final_sr = probe_audio(wav_path)
    return AudioProcessResult(
        wav_path=wav_path,
        mp3_path=mp3_path,
        duration=round(final_duration, 3),
        sample_rate=final_sr,
        preset=preset,
        speed_factor=effective_speed,
    )
