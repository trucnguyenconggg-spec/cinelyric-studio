"""Timeline Builder: merges audio metadata, beat analysis, aligned lyrics, and video assets into timeline.json."""

from __future__ import annotations

import json
import random
import subprocess
from pathlib import Path
from typing import Any

from beat_analyzer import is_in_drop

VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm", ".mkv"}

TYPOGRAPHY_STYLES = [
    "cinematic_fade_blur",
    "hero_keyword_mix",
    "karaoke_glow",
    "glitch_impact",
    "stacked_minimalist",
]

# Common Vietnamese stop/function words to deprioritize when choosing hero keywords
VI_STOPWORDS = {
    "và", "của", "là", "có", "cho", "với", "những", "các", "một", "trong",
    "khi", "như", "thì", "mà", "đã", "đang", "sẽ", "về", "từ", "đến",
    "ở", "tại", "bởi", "vì", "nếu", "hay", "hoặc", "nhưng", "lại", "rồi",
    "ta", "em", "anh", "tôi", "người", "chỉ", "cũng", "vẫn", "để", "này",
}


def probe_video_duration(video_path: Path) -> float:
    """Return video duration in seconds via ffprobe."""
    try:
        cmd = [
            "ffprobe",
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            str(video_path),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=True)
        info = json.loads(proc.stdout)
        return max(0.5, float(info.get("format", {}).get("duration", 5.0)))
    except Exception:
        return 5.0


def scan_video_assets(assets_video_dir: Path) -> list[dict[str, Any]]:
    """Scan assets/videos/ for usable video clips."""
    if not assets_video_dir.exists():
        return []
    clips: list[dict[str, Any]] = []
    for p in sorted(assets_video_dir.iterdir()):
        if p.is_file() and p.suffix.lower() in VIDEO_EXTENSIONS:
            clips.append(
                {
                    "filename": p.name,
                    "url": f"/assets/videos/{p.name}",
                    "duration": round(probe_video_duration(p), 3),
                }
            )
    return clips


def _pick_hero_keyword_indices(words: list[dict[str, Any]]) -> list[int]:
    """Select 1–2 emotionally salient or closing words for HeroKeywordMix."""
    n = len(words)
    if n == 0:
        return []
    if n <= 2:
        return [n - 1]

    # Score words by length & non-stopword status, favoring the final word
    scored: list[tuple[float, int]] = []
    for idx, w in enumerate(words):
        clean = w["word"].strip(".,!?;:\"'()[]").lower()
        score = float(len(clean))
        if clean in VI_STOPWORDS:
            score *= 0.35
        if idx == n - 1:
            score += 3.0
        scored.append((score, idx))

    scored.sort(key=lambda x: x[0], reverse=True)
    primary = scored[0][1]
    if n >= 5 and len(scored) > 1:
        secondary = scored[1][1]
        if abs(secondary - primary) >= 2:
            return sorted([primary, secondary])
    return [primary]


def _average_energy(
    start: float,
    end: float,
    energy_curve: list[float],
    sample_rate: int = 10,
) -> float:
    if not energy_curve:
        return 0.5
    i0 = max(0, int(start * sample_rate))
    i1 = min(len(energy_curve), max(i0 + 1, int(end * sample_rate)))
    segment = energy_curve[i0:i1]
    if not segment:
        return 0.5
    return round(float(sum(segment) / len(segment)), 3)


def _assign_typography_styles(
    phrases: list[dict[str, Any]],
    energy_curve: list[float],
    energy_peaks: list[dict[str, float]],
    sample_rate: int = 10,
) -> list[dict[str, Any]]:
    """Enrich phrases with energy, drop flag, hero keywords, and anti-repetitive style assignment."""
    calm_cycle = ["cinematic_fade_blur", "hero_keyword_mix", "stacked_minimalist", "karaoke_glow"]
    drop_cycle = ["glitch_impact", "karaoke_glow", "hero_keyword_mix", "stacked_minimalist"]

    last_style: str | None = None
    calm_cursor = 0
    drop_cursor = 0
    enriched: list[dict[str, Any]] = []

    for idx, phrase in enumerate(phrases):
        mid_t = (phrase["start"] + phrase["end"]) * 0.5
        energy = _average_energy(phrase["start"], phrase["end"], energy_curve, sample_rate)
        drop = is_in_drop(mid_t, energy_peaks) or energy >= 0.72

        if drop:
            candidate = drop_cycle[drop_cursor % len(drop_cycle)]
            drop_cursor += 1
        else:
            candidate = calm_cycle[calm_cursor % len(calm_cycle)]
            calm_cursor += 1

        if candidate == last_style:
            pool = drop_cycle if drop else calm_cycle
            candidate = pool[(pool.index(candidate) + 1) % len(pool)]

        last_style = candidate
        enriched.append(
            {
                **phrase,
                "energy": energy,
                "is_drop": drop,
                "style": candidate,
                "hero_indices": _pick_hero_keyword_indices(phrase.get("words", [])),
                "alignment": ["center", "left", "right"][idx % 3],
            }
        )

    return enriched


def _build_video_segments(
    scene_cuts: list[dict[str, Any]],
    video_assets: list[dict[str, Any]],
    seed: int = 42,
) -> list[dict[str, Any]]:
    """Assign video clips to scene cuts, picking middle segments or looping seamlessly."""
    if not video_assets:
        return []

    rng = random.Random(seed)
    segments: list[dict[str, Any]] = []
    last_clip_name: str | None = None

    for cut in scene_cuts:
        candidates = [c for c in video_assets if c["filename"] != last_clip_name] or video_assets
        clip = rng.choice(candidates)
        last_clip_name = clip["filename"]

        seg_dur = max(0.2, cut["end"] - cut["start"])
        clip_dur = clip["duration"]

        if clip_dur > seg_dur + 0.6:
            # Prefer middle slice of the video clip for richer motion
            max_offset = clip_dur - seg_dur
            clip_start = round(rng.uniform(max_offset * 0.2, max_offset * 0.75), 3)
            loop = False
        else:
            clip_start = 0.0
            loop = True

        segments.append(
            {
                "index": cut["index"],
                "start": cut["start"],
                "end": cut["end"],
                "transition": cut["transition"],
                "is_drop": cut["is_drop"],
                "video_url": clip["url"],
                "filename": clip["filename"],
                "clip_start": clip_start,
                "clip_duration": clip_dur,
                "loop": loop,
            }
        )

    return segments


def build_timeline(
    job_id: str,
    title: str,
    audio_url: str,
    audio_preset: str,
    speed_factor: float,
    beat_data: dict[str, Any],
    phrases: list[dict[str, Any]],
    alignment_mode: str,
    assets_video_dir: Path,
    fps: int = 30,
    effect_density: str = "balanced",
    overlays: dict[str, bool] | None = None,
) -> dict[str, Any]:
    """Assemble the complete timeline.json consumed by Remotion and Frontend Preview."""
    video_assets = scan_video_assets(assets_video_dir)
    use_procedural_bg = len(video_assets) == 0

    enriched_phrases = _assign_typography_styles(
        phrases=phrases,
        energy_curve=beat_data.get("energy_curve", []),
        energy_peaks=beat_data.get("energy_peaks", []),
        sample_rate=beat_data.get("energy_sample_rate", 10),
    )

    video_segments = _build_video_segments(
        scene_cuts=beat_data.get("scene_cuts", []),
        video_assets=video_assets,
        seed=abs(hash(job_id)) % 100000,
    )

    default_overlays = {
        "film_grain": True,
        "vhs_scanlines": True,
        "cold_light_leaks": True,
        "letterbox": False,
    }
    if overlays:
        default_overlays.update(overlays)

    return {
        "version": "1.0",
        "job_id": job_id,
        "title": title,
        "fps": 60 if int(fps) == 60 else 30,
        "width": 1080,
        "height": 1920,
        "duration": beat_data["duration"],
        "audio": {
            "url": audio_url,
            "preset": audio_preset,
            "speed_factor": speed_factor,
            "tempo": beat_data["tempo"],
        },
        "visual": {
            "effect_density": effect_density,
            "use_procedural_bg": use_procedural_bg,
            "video_asset_count": len(video_assets),
            "overlays": default_overlays,
            "grading": {
                "brightness": 0.62,
                "contrast": 1.18,
                "saturate": 0.58,
                "vignette_strength": 0.72,
            },
        },
        "beats": beat_data["beats"],
        "onsets": beat_data["onsets"],
        "energy_sample_rate": beat_data["energy_sample_rate"],
        "energy_curve": beat_data["energy_curve"],
        "energy_peaks": beat_data["energy_peaks"],
        "scene_cuts": beat_data["scene_cuts"],
        "video_segments": video_segments,
        "alignment_mode": alignment_mode,
        "phrases": enriched_phrases,
    }
