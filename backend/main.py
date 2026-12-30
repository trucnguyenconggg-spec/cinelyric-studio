"""CineLyric Studio — FastAPI Backend Server."""

from __future__ import annotations

import json
import logging
import math
import shutil
import subprocess
import uuid
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from audio_engine import PRESET_LABELS, AudioPreset, process_audio
from beat_analyzer import EffectDensity, analyze_beats
from lyrics_aligner import extract_or_align_lyrics
from render_manager import RenderManager
from timeline_builder import build_timeline, scan_video_assets

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("cinelyric")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
WORKSPACE_DIR = PROJECT_ROOT / "workspace"
ASSETS_VIDEO_DIR = PROJECT_ROOT / "assets" / "videos"
WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
ASSETS_VIDEO_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="CineLyric Studio API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/workspace", StaticFiles(directory=str(WORKSPACE_DIR)), name="workspace")
app.mount("/assets/videos", StaticFiles(directory=str(ASSETS_VIDEO_DIR)), name="asset_videos")

render_manager = RenderManager(project_root=PROJECT_ROOT, workspace_dir=WORKSPACE_DIR)


def _check_ffmpeg() -> str | None:
    try:
        proc = subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True, check=True)
        return proc.stdout.splitlines()[0] if proc.stdout else "installed"
    except Exception:
        return None


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    videos = scan_video_assets(ASSETS_VIDEO_DIR)
    return {
        "status": "ok",
        "ffmpeg": _check_ffmpeg(),
        "video_assets_count": len(videos),
        "procedural_fallback_active": len(videos) == 0,
        "presets": PRESET_LABELS,
    }


@app.get("/api/assets/videos")
def list_video_assets() -> dict[str, Any]:
    videos = scan_video_assets(ASSETS_VIDEO_DIR)
    return {
        "directory": str(ASSETS_VIDEO_DIR),
        "count": len(videos),
        "use_procedural_fallback": len(videos) == 0,
        "videos": videos,
    }


@app.post("/api/process")
async def process_track(
    audio: UploadFile = File(...),
    lyrics: str = Form(default=""),
    title: str = Form(default=""),
    audio_preset: AudioPreset = Form(default="clean_master"),
    slowed_speed: float = Form(default=0.90),
    effect_density: EffectDensity = Form(default="balanced"),
    fps: int = Form(default=30),
    whisper_model: str = Form(default="small"),
    skip_whisper: bool = Form(default=False),
    film_grain: bool = Form(default=True),
    vhs_scanlines: bool = Form(default=True),
    cold_light_leaks: bool = Form(default=True),
    letterbox: bool = Form(default=False),
) -> dict[str, Any]:
    """Full automated pipeline: Master audio -> Beat analysis -> Lyrics alignment -> timeline.json."""
    if not audio.filename:
        raise HTTPException(status_code=400, detail="Vui lòng chọn file âm thanh (.mp3/.wav)")

    ext = Path(audio.filename).suffix.lower() or ".mp3"
    if ext not in {".mp3", ".wav", ".m4a", ".flac", ".ogg", ".aac"}:
        raise HTTPException(status_code=400, detail=f"Định dạng âm thanh không hỗ trợ: {ext}")

    job_id = uuid.uuid4().hex[:10]
    job_dir = WORKSPACE_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    raw_audio_path = job_dir / f"input{ext}"
    with raw_audio_path.open("wb") as f:
        shutil.copyfileobj(audio.file, f)

    track_title = title.strip() or Path(audio.filename).stem

    try:
        # 1. Audio Enhancement & Mastering (run FIRST so timestamps stay synced for slowed_reverb)
        logger.info("[%s] Mastering audio with preset=%s", job_id, audio_preset)
        audio_res = process_audio(
            input_path=raw_audio_path,
            output_dir=job_dir,
            preset=audio_preset,
            slowed_speed=slowed_speed,
        )

        # 2. Beat, Onset & Energy Drop Analysis
        logger.info("[%s] Analyzing beats & drops...", job_id)
        beat_data = analyze_beats(audio_res.wav_path, effect_density=effect_density)

        # 3. Vietnamese Word-Level Lyrics Extraction / Forced Alignment
        logger.info("[%s] Aligning lyrics (skip_whisper=%s)...", job_id, skip_whisper)
        phrases, alignment_mode = extract_or_align_lyrics(
            wav_path=audio_res.wav_path,
            duration=audio_res.duration,
            beats=beat_data["beats"],
            lyrics_text=lyrics,
            model_size=whisper_model,
            skip_whisper=skip_whisper,
        )

        # 4. Build timeline.json
        timeline = build_timeline(
            job_id=job_id,
            title=track_title,
            audio_url=f"/workspace/{job_id}/mastered.mp3",
            audio_preset=audio_preset,
            speed_factor=audio_res.speed_factor,
            beat_data=beat_data,
            phrases=phrases,
            alignment_mode=alignment_mode,
            assets_video_dir=ASSETS_VIDEO_DIR,
            fps=fps,
            effect_density=effect_density,
            overlays={
                "film_grain": film_grain,
                "vhs_scanlines": vhs_scanlines,
                "cold_light_leaks": cold_light_leaks,
                "letterbox": letterbox,
            },
        )

        timeline_path = job_dir / "timeline.json"
        timeline_path.write_text(json.dumps(timeline, ensure_ascii=False, indent=2), encoding="utf-8")

        return {"job_id": job_id, "timeline": timeline}
    except subprocess.CalledProcessError as exc:
        logger.error("[%s] FFmpeg failed: %s", job_id, exc.stderr)
        raise HTTPException(status_code=500, detail=f"FFmpeg xử lý lỗi: {exc.stderr[-300:]}") from exc
    except Exception as exc:
        logger.exception("[%s] Pipeline error", job_id)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.get("/api/demo")
def create_demo_job_get(
    audio_preset: AudioPreset = "cinematic_reverb",
    effect_density: EffectDensity = "balanced",
    fps: int = 30,
) -> dict[str, Any]:
    return create_demo_job(audio_preset=audio_preset, effect_density=effect_density, fps=fps)


@app.post("/api/demo")
def create_demo_job(
    audio_preset: AudioPreset = Form(default="cinematic_reverb"),
    effect_density: EffectDensity = Form(default="balanced"),
    fps: int = Form(default=30),
) -> dict[str, Any]:
    """Generate a 14-second atmospheric dark-cold synth/kick demo track with Vietnamese lyrics for instant testing."""
    job_id = f"demo_{uuid.uuid4().hex[:6]}"
    job_dir = WORKSPACE_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    sr = 44100
    dur = 14.0
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)

    # Atmospheric minor pad (A minor: A2, E3, C4) + dynamic swell & drop after 6.5s
    pad = (
        0.18 * np.sin(2 * math.pi * 110.0 * t)
        + 0.14 * np.sin(2 * math.pi * 164.81 * t)
        + 0.10 * np.sin(2 * math.pi * 261.63 * t * (1 + 0.002 * np.sin(2 * math.pi * 0.5 * t)))
    )
    envelope = np.where(t < 6.5, 0.45 + 0.25 * (t / 6.5), 0.95)
    signal = pad * envelope

    # Add punchy kick drum at 105 BPM (~0.571s per beat), stronger during drop
    beat_interval = 60.0 / 105.0
    bt = 0.0
    while bt < dur - 0.2:
        start_idx = int(bt * sr)
        kick_len = int(0.18 * sr)
        end_idx = min(len(signal), start_idx + kick_len)
        kt = np.linspace(0, (end_idx - start_idx) / sr, end_idx - start_idx, endpoint=False)
        freq_sweep = 135.0 * np.exp(-kt * 22.0) + 42.0
        kick = np.sin(2 * math.pi * np.cumsum(freq_sweep) / sr) * np.exp(-kt * 16.0)
        amp = 0.65 if bt >= 6.5 else 0.30
        signal[start_idx:end_idx] += amp * kick
        bt += beat_interval

    signal = np.clip(signal, -0.95, 0.95).astype(np.float32)
    stereo = np.stack([signal, signal * 0.98], axis=1)
    raw_wav = job_dir / "input.wav"
    sf.write(str(raw_wav), stereo, sr)

    demo_lyrics = (
        "Đêm lạnh rơi trên phố vắng ánh đèn mờ\n"
        "Gió cuốn đi từng ký ức không tên\n"
        "Giữa màn sương xanh ta tìm lại nhịp tim\n"
        "Chạm vào cơn mơ vỡ tan theo tiếng mưa\n"
        "Đừng quay lưng khi ánh sáng dần phai\n"
        "Chỉ còn lại dư âm lạnh giữa đêm dài"
    )

    audio_res = process_audio(raw_wav, job_dir, preset=audio_preset)
    beat_data = analyze_beats(audio_res.wav_path, effect_density=effect_density)
    phrases, alignment_mode = extract_or_align_lyrics(
        wav_path=audio_res.wav_path,
        duration=audio_res.duration,
        beats=beat_data["beats"],
        lyrics_text=demo_lyrics,
        skip_whisper=True,
    )

    timeline = build_timeline(
        job_id=job_id,
        title="Đêm Lạnh Điện Ảnh (Demo)",
        audio_url=f"/workspace/{job_id}/mastered.mp3",
        audio_preset=audio_preset,
        speed_factor=audio_res.speed_factor,
        beat_data=beat_data,
        phrases=phrases,
        alignment_mode=alignment_mode,
        assets_video_dir=ASSETS_VIDEO_DIR,
        fps=fps,
        effect_density=effect_density,
    )
    (job_dir / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"job_id": job_id, "timeline": timeline}


@app.get("/api/jobs/{job_id}/timeline")
def get_timeline(job_id: str) -> dict[str, Any]:
    timeline_path = WORKSPACE_DIR / job_id / "timeline.json"
    if not timeline_path.exists():
        raise HTTPException(status_code=404, detail="Không tìm thấy timeline cho job này")
    return json.loads(timeline_path.read_text(encoding="utf-8"))


@app.put("/api/jobs/{job_id}/timeline")
async def update_timeline(job_id: str, request: Request) -> dict[str, Any]:
    """Allow frontend to persist live visual/overlay/fps edits before MP4 export."""
    timeline_path = WORKSPACE_DIR / job_id / "timeline.json"
    if not timeline_path.exists():
        raise HTTPException(status_code=404, detail="Không tìm thấy timeline cho job này")
    payload = await request.json()
    timeline_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


@app.post("/api/jobs/{job_id}/render")
def trigger_render(job_id: str, request: Request) -> dict[str, Any]:
    timeline_path = WORKSPACE_DIR / job_id / "timeline.json"
    if not timeline_path.exists():
        raise HTTPException(status_code=404, detail="Không tìm thấy timeline để render")
    origin = str(request.base_url).rstrip("/")
    return render_manager.start_render(job_id=job_id, timeline_path=timeline_path, backend_origin=origin)


@app.get("/api/jobs/{job_id}/render-status")
def render_status(job_id: str) -> dict[str, Any]:
    return render_manager.get_status(job_id)
