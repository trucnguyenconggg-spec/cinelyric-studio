"""Background Remotion MP4 Render Manager with real-time progress tracking."""

from __future__ import annotations

import json
import os
import re
import subprocess
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


@dataclass
class RenderState:
    job_id: str
    status: str = "idle"  # idle | queued | rendering | completed | failed
    progress: int = 0
    message: str = ""
    output_url: str | None = None
    output_path: str | None = None
    error: str | None = None
    started_at: float | None = None
    finished_at: float | None = None
    logs: list[str] = field(default_factory=list)


class RenderManager:
    def __init__(self, project_root: Path, workspace_dir: Path, backend_base_url: str = "http://127.0.0.1:8000"):
        self.project_root = project_root
        self.remotion_dir = project_root / "remotion"
        self.workspace_dir = workspace_dir
        self.backend_base_url = backend_base_url.rstrip("/")
        self._states: dict[str, RenderState] = {}
        self._lock = threading.Lock()

    def get_status(self, job_id: str) -> dict[str, Any]:
        with self._lock:
            state = self._states.get(job_id)
            if not state:
                output_file = self.workspace_dir / job_id / "output.mp4"
                if output_file.exists():
                    return {
                        "job_id": job_id,
                        "status": "completed",
                        "progress": 100,
                        "message": "Video đã sẵn sàng tải xuống",
                        "output_url": f"/workspace/{job_id}/output.mp4",
                        "error": None,
                    }
                return {
                    "job_id": job_id,
                    "status": "idle",
                    "progress": 0,
                    "message": "Chưa render",
                    "output_url": None,
                    "error": None,
                }
            return {
                "job_id": state.job_id,
                "status": state.status,
                "progress": state.progress,
                "message": state.message,
                "output_url": state.output_url,
                "error": state.error,
                "logs": state.logs[-15:],
            }

    def start_render(self, job_id: str, timeline_path: Path, backend_origin: str | None = None) -> dict[str, Any]:
        with self._lock:
            existing = self._states.get(job_id)
            if existing and existing.status in {"queued", "rendering"}:
                return self.get_status(job_id)
            state = RenderState(
                job_id=job_id,
                status="queued",
                progress=2,
                message="Đang chuẩn bị Remotion render engine...",
                started_at=time.time(),
            )
            self._states[job_id] = state

        origin = (backend_origin or self.backend_base_url).rstrip("/")
        thread = threading.Thread(
            target=self._run_render,
            args=(job_id, timeline_path, origin),
            daemon=True,
        )
        thread.start()
        return self.get_status(job_id)

    def _run_render(self, job_id: str, timeline_path: Path, origin: str) -> None:
        job_dir = self.workspace_dir / job_id
        output_mp4 = job_dir / "output.mp4"
        props_file = job_dir / "render_props.json"

        try:
            timeline = json.loads(timeline_path.read_text(encoding="utf-8"))
            # Convert relative URLs to absolute URLs pointing at FastAPI so Remotion headless browser fetches them cleanly
            audio_url = timeline["audio"]["url"]
            if audio_url.startswith("/"):
                timeline["audio"]["url"] = f"{origin}{audio_url}"

            for seg in timeline.get("video_segments", []):
                if seg.get("video_url", "").startswith("/"):
                    seg["video_url"] = f"{origin}{seg['video_url']}"

            props_payload = {"timeline": timeline}
            props_file.write_text(json.dumps(props_payload, ensure_ascii=False), encoding="utf-8")

            with self._lock:
                st = self._states[job_id]
                st.status = "rendering"
                st.progress = 5
                st.message = "Đang bundle Remotion & khởi chạy render..."

            cmd = [
                "npx",
                "remotion",
                "render",
                "src/index.ts",
                "CineLyric9x16",
                str(output_mp4),
                f"--props={props_file}",
                "--codec=h264",
                "--pixel-format=yuv420p",
                "--crf=18",
                "--log=info",
            ]

            env = os.environ.copy()
            env["CI"] = "1"

            proc = subprocess.Popen(
                cmd,
                cwd=str(self.remotion_dir),
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                env=env,
            )

            render_re = re.compile(r"Rendered\s+(\d+)/(\d+)", re.IGNORECASE)
            stitch_re = re.compile(r"Stitch(?:ed|ing)\s+(\d+)/(\d+)", re.IGNORECASE)
            pct_re = re.compile(r"(\d{1,3})%")

            assert proc.stdout is not None
            for raw_line in proc.stdout:
                line = raw_line.strip()
                if not line:
                    continue
                with self._lock:
                    st = self._states[job_id]
                    st.logs.append(line)
                    if len(st.logs) > 80:
                        st.logs = st.logs[-80:]

                    m_render = render_re.search(line)
                    m_stitch = stitch_re.search(line)
                    if m_render:
                        cur, tot = int(m_render.group(1)), max(1, int(m_render.group(2)))
                        st.progress = min(85, 8 + int((cur / tot) * 77))
                        st.message = f"Đang render khung hình ({cur}/{tot})..."
                    elif m_stitch:
                        cur, tot = int(m_stitch.group(1)), max(1, int(m_stitch.group(2)))
                        st.progress = min(98, 85 + int((cur / tot) * 13))
                        st.message = f"Đang ghép video & âm thanh ({cur}/{tot})..."
                    elif "Bundling" in line:
                        st.progress = max(st.progress, 6)
                        st.message = "Đang đóng gói Remotion bundle..."
                    else:
                        m_pct = pct_re.search(line)
                        if m_pct and "Rendered" in line:
                            st.progress = min(88, max(st.progress, int(m_pct.group(1))))

            rc = proc.wait()
            with self._lock:
                st = self._states[job_id]
                st.finished_at = time.time()
                if rc == 0 and output_mp4.exists():
                    st.status = "completed"
                    st.progress = 100
                    st.message = "Xuất video MP4 thành công!"
                    st.output_url = f"/workspace/{job_id}/output.mp4"
                    st.output_path = str(output_mp4)
                else:
                    st.status = "failed"
                    st.error = f"Remotion thoát với mã lỗi {rc}. Xem logs để biết chi tiết."
                    st.message = "Render thất bại"
        except Exception as exc:
            with self._lock:
                st = self._states[job_id]
                st.status = "failed"
                st.error = str(exc)
                st.message = "Lỗi trong quá trình render"
                st.finished_at = time.time()
