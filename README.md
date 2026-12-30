# CineLyric Studio — Dark Cold Cinematic 9:16 Music Video Generator

Ứng dụng Local Web App tự động tạo video âm nhạc khung dọc **9:16 (1080×1920, 30fps / 60fps)** phong cách **Tối lạnh điện ảnh (Dark Cold Cinematic)** từ file nhạc đầu vào.

## Tính năng nổi bật
- **Audio Enhancement & Mastering (FFmpeg, -14 LUFS):**
  1. `Original + Clean Master` — Treble trong, sub-bass chắc, limiter & chuẩn `-14 LUFS`.
  2. `Cinematic Reverb` — Không gian reverb rộng sâu lắng, stereo widening, bass ấm.
  3. `Slowed + Reverb` — Giảm tốc `0.88x–0.92x` kèm reverb điện ảnh (tự động đồng bộ lại toàn bộ timestamps).
  4. `Deep Bass Boost` — Đẩy mạnh dải trầm `60Hz–100Hz` không rè.
- **Khớp lời tiếng Việt & Bắt nhịp (`stable-ts` + `faster-whisper` + `librosa`):**
  - Tự động tách lời tiếng Việt cấp độ từng từ (`word-level timestamps`).
  - Hỗ trợ **Forced Alignment** khi dán sẵn lời tiếng Việt để đảm bảo chính tả 100%.
  - Tự động phát hiện nhịp mạnh (`beats`, `onsets`) và đoạn cao trào / drop (`energy_peaks`).
- **5 kiểu Kinetic Typography tự động luân phiên (Font tiếng Việt):**
  1. *Cinematic Fade & Blur*
  2. *Hero Keyword Mix* (*Playfair Display Italic* / *Dancing Script* + *Be Vietnam Pro*)
  3. *Word-by-Word Karaoke Glow*
  4. *Glitch / Impact Cut* (RGB Chromatic Aberration theo nhịp drop)
  5. *Stacked Minimalist* (xếp dòng lệch trái/phải/giữa)
- **Dark Cold Cinematic Color Grading + Overlays + Procedural Fallback:**
  - Thả video nền vào `assets/videos/` để tự động cắt/loop theo nhịp.
  - Khi `assets/videos/` trống, tự động dùng nền **Dark Cold Procedural Background** (sương khói & ánh sáng lạnh trừu tượng bằng Canvas) để chạy mượt ngay lập tức.
  - Tùy chọn bật/tắt: Film Grain 35mm, VHS Scanlines, Cold Light Leaks, Cinematic Letterbox.

## Cài đặt & Khởi chạy

```bash
# 1. Cài đặt môi trường (FFmpeg, Python venv, Remotion & Frontend)
./scripts/setup.sh

# 2. Khởi chạy đồng thời Backend (8000) & Web Studio (5173)
./scripts/start.sh
```

Mở trình duyệt tại `http://localhost:5173` để sử dụng (có nút **Demo 14s** để chạy thử ngay toàn bộ pipeline).
