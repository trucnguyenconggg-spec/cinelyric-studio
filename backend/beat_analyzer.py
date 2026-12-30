"""Beat, Onset, and Energy Drop Analysis Engine using librosa."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Literal

import librosa
import numpy as np

EffectDensity = Literal["subtle", "balanced", "intense"]


def _smooth(arr: np.ndarray, window: int) -> np.ndarray:
    if len(arr) < window or window <= 1:
        return arr
    kernel = np.ones(window, dtype=np.float32) / float(window)
    return np.convolve(arr, kernel, mode="same")


def analyze_beats(
    wav_path: Path,
    effect_density: EffectDensity = "balanced",
) -> dict[str, Any]:
    """Analyze beats, onsets, RMS energy curve, energy peaks (drops), and scene cuts."""
    y, sr = librosa.load(str(wav_path), sr=22050, mono=True)
    duration = float(librosa.get_duration(y=y, sr=sr))

    hop_length = 512

    # 1. Onset strength envelope & percussive separation for sharper beat tracking
    onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop_length)
    tempo_raw, beat_frames = librosa.beat.beat_track(
        onset_envelope=onset_env,
        sr=sr,
        hop_length=hop_length,
        trim=False,
    )
    tempo = float(np.atleast_1d(tempo_raw)[0]) if tempo_raw is not None else 110.0
    if not np.isfinite(tempo) or tempo <= 0:
        tempo = 110.0

    beats = librosa.frames_to_time(beat_frames, sr=sr, hop_length=hop_length)
    beats_list = [round(float(t), 3) for t in beats if 0.0 <= t <= duration]

    # 2. Percussive onsets (filtered to strong hits)
    onset_frames = librosa.onset.onset_detect(
        onset_envelope=onset_env,
        sr=sr,
        hop_length=hop_length,
        backtrack=False,
        delta=0.18,
        wait=6,
    )
    onsets = librosa.frames_to_time(onset_frames, sr=sr, hop_length=hop_length)
    onsets_list = [round(float(t), 3) for t in onsets if 0.0 <= t <= duration]

    # 3. Normalized RMS energy curve sampled at 10Hz (every 0.1s)
    rms = librosa.feature.rms(y=y, hop_length=hop_length)[0]
    rms_times = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop_length)
    rms_smooth = _smooth(rms, window=15)

    p95 = float(np.percentile(rms_smooth, 95)) if len(rms_smooth) else 1.0
    p05 = float(np.percentile(rms_smooth, 5)) if len(rms_smooth) else 0.0
    denom = max(p95 - p05, 1e-6)
    rms_norm = np.clip((rms_smooth - p05) / denom, 0.0, 1.0)

    sample_step = 0.1
    grid_times = np.arange(0.0, max(duration, sample_step), sample_step)
    energy_curve = (
        np.interp(grid_times, rms_times, rms_norm).tolist()
        if len(rms_times) > 1
        else [0.5] * len(grid_times)
    )
    energy_curve = [round(float(v), 3) for v in energy_curve]

    # 4. Detect energy peaks / drops (sustained regions above dynamic threshold)
    drop_threshold = 0.68
    energy_peaks: list[dict[str, float]] = []
    in_peak = False
    peak_start = 0.0
    peak_vals: list[float] = []

    for idx, val in enumerate(energy_curve):
        t = idx * sample_step
        if val >= drop_threshold and not in_peak:
            in_peak = True
            peak_start = t
            peak_vals = [val]
        elif val >= drop_threshold - 0.08 and in_peak:
            peak_vals.append(val)
        elif in_peak:
            in_peak = False
            peak_end = t
            if peak_end - peak_start >= 1.2:
                energy_peaks.append(
                    {
                        "start": round(peak_start, 3),
                        "end": round(peak_end, 3),
                        "intensity": round(float(np.mean(peak_vals)), 3),
                    }
                )
            peak_vals = []

    if in_peak:
        peak_end = duration
        if peak_end - peak_start >= 1.2:
            energy_peaks.append(
                {
                    "start": round(peak_start, 3),
                    "end": round(peak_end, 3),
                    "intensity": round(float(np.mean(peak_vals)), 3),
                }
            )

    # 5. Beat-synced scene cuts (faster cuts on drops, slower on calm verses)
    scene_cuts = _build_scene_cuts(
        beats=beats_list,
        duration=duration,
        energy_peaks=energy_peaks,
        effect_density=effect_density,
    )

    return {
        "tempo": round(tempo, 2),
        "duration": round(duration, 3),
        "beats": beats_list,
        "onsets": onsets_list,
        "energy_sample_rate": 10,
        "energy_curve": energy_curve,
        "energy_peaks": energy_peaks,
        "scene_cuts": scene_cuts,
    }


def is_in_drop(t: float, energy_peaks: list[dict[str, float]]) -> bool:
    return any(p["start"] <= t <= p["end"] for p in energy_peaks)


def _build_scene_cuts(
    beats: list[float],
    duration: float,
    energy_peaks: list[dict[str, float]],
    effect_density: EffectDensity,
) -> list[dict[str, Any]]:
    """Build beat-aligned scene cut markers with transition types."""
    if effect_density == "subtle":
        calm_step, drop_step = 12, 8
    elif effect_density == "intense":
        calm_step, drop_step = 6, 3
    else:
        calm_step, drop_step = 8, 4

    cut_times: list[float] = [0.0]
    if len(beats) >= 4:
        idx = 0
        while idx < len(beats):
            t = beats[idx]
            step = drop_step if is_in_drop(t, energy_peaks) else calm_step
            idx += step
            if idx < len(beats):
                next_t = beats[idx]
                if next_t - cut_times[-1] >= 1.4 and duration - next_t >= 1.0:
                    cut_times.append(round(next_t, 3))
    else:
        # Fallback uniform cuts when beat track is sparse
        interval = 4.0 if effect_density != "intense" else 2.5
        t = interval
        while t < duration - 1.0:
            cut_times.append(round(t, 3))
            t += interval

    transitions_calm = ["cross_dissolve", "beat_pump", "cross_dissolve", "hard_cut"]
    transitions_drop = ["hard_cut", "flash_cut", "beat_pump", "hard_cut"]

    cuts: list[dict[str, Any]] = []
    for i, start_t in enumerate(cut_times):
        end_t = cut_times[i + 1] if i + 1 < len(cut_times) else round(duration, 3)
        drop = is_in_drop(start_t, energy_peaks)
        pool = transitions_drop if drop else transitions_calm
        transition = "none" if i == 0 else pool[i % len(pool)]
        cuts.append(
            {
                "index": i,
                "start": start_t,
                "end": end_t,
                "is_drop": drop,
                "transition": transition,
            }
        )
    return cuts
