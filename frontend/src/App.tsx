import {
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Music,
  Sliders,
  Sparkles,
  Upload,
  Video,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  DEFAULT_DEMO_TIMELINE,
  type EffectDensity,
  type OverlaySettings,
  type TimelineData,
} from '@remotion-src/types/timeline';
import { PreviewPlayer } from './components/PreviewPlayer';

type AudioPresetKey = 'clean_master' | 'cinematic_reverb' | 'slowed_reverb' | 'deep_bass';

interface HealthInfo {
  status: string;
  ffmpeg: string | null;
  video_assets_count: number;
  procedural_fallback_active: boolean;
}

interface RenderStatus {
  job_id: string;
  status: 'idle' | 'queued' | 'rendering' | 'completed' | 'failed';
  progress: number;
  message: string;
  output_url: string | null;
  error: string | null;
}

const AUDIO_PRESETS: Array<{ key: AudioPresetKey; name: string; desc: string }> = [
  {
    key: 'clean_master',
    name: 'Original + Clean Master',
    desc: 'Treble trong, sub-bass chắc, limiter & chuẩn -14 LUFS',
  },
  {
    key: 'cinematic_reverb',
    name: 'Cinematic Reverb',
    desc: 'Không gian reverb sâu lắng, stereo rộng, bass ấm',
  },
  {
    key: 'slowed_reverb',
    name: 'Slowed + Reverb',
    desc: 'Giảm tốc 0.88x–0.92x kèm reverb, tự đồng bộ timestamps',
  },
  {
    key: 'deep_bass',
    name: 'Deep Bass Boost',
    desc: 'Đẩy mạnh 60Hz–100Hz không rè, tối ưu remix/chill',
  },
];

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(`Máy chủ trả về HTTP ${res.status}: ${text.slice(0, 120) || 'Không phải JSON'}`);
  }
}

export const App: React.FC = () => {
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [lyrics, setLyrics] = useState('');
  const [audioPreset, setAudioPreset] = useState<AudioPresetKey>('cinematic_reverb');
  const [slowedSpeed, setSlowedSpeed] = useState(0.9);
  const [effectDensity, setEffectDensity] = useState<EffectDensity>('balanced');
  const [fps, setFps] = useState<30 | 60>(30);
  const [whisperModel, setWhisperModel] = useState<'base' | 'small' | 'medium'>('small');
  const [skipWhisper, setSkipWhisper] = useState(false);

  const [overlays, setOverlays] = useState<OverlaySettings>({
    film_grain: true,
    vhs_scanlines: true,
    cold_light_leaks: true,
    letterbox: false,
  });

  const [timeline, setTimeline] = useState<TimelineData>(DEFAULT_DEMO_TIMELINE);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [renderStatus, setRenderStatus] = useState<RenderStatus | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data: HealthInfo) => {
        setHealth(data);
        if (data.video_assets_count === 0) {
          setTimeline((prev) => ({
            ...prev,
            visual: { ...prev.visual, use_procedural_bg: true, video_asset_count: 0 },
          }));
        }
      })
      .catch(() => setHealth(null));
  }, []);

  // Poll render status while rendering
  useEffect(() => {
    if (!activeJobId || !renderStatus || !['queued', 'rendering'].includes(renderStatus.status)) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${activeJobId}/render-status`);
        const data = (await parseJsonSafe(res)) as unknown as RenderStatus;
        setRenderStatus(data);
      } catch {
        // ignore transient poll errors
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [activeJobId, renderStatus?.status]);

  // Sync live overlay / density / fps / background mode tweaks directly into Preview timeline
  const applyLiveTimelinePatch = (patch: Partial<TimelineData['visual']>, nextFps?: 30 | 60) => {
    setTimeline((prev) => {
      const updated: TimelineData = {
        ...prev,
        fps: nextFps ?? prev.fps,
        visual: {
          ...prev.visual,
          ...patch,
          overlays: patch.overlays ? { ...prev.visual.overlays, ...patch.overlays } : prev.visual.overlays,
        },
      };
      if (activeJobId) {
        fetch(`/api/jobs/${activeJobId}/timeline`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        }).catch(() => {});
      }
      return updated;
    });
  };

  const toggleOverlay = (key: keyof OverlaySettings) => {
    const next = { ...overlays, [key]: !overlays[key] };
    setOverlays(next);
    applyLiveTimelinePatch({ overlays: next });
  };

  const toggleBackgroundMode = () => {
    applyLiveTimelinePatch({ use_procedural_bg: !timeline.visual.use_procedural_bg });
  };

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    setAudioFile(file);
    setErrorMsg(null);
  };

  const handleProcessAudio = async () => {
    if (!audioFile) {
      setErrorMsg('Hãy bấm chọn hoặc kéo thả một file nhạc (.mp3/.wav) trước khi phân tích.');
      return;
    }
    setIsProcessing(true);
    setErrorMsg(null);
    setRenderStatus(null);

    try {
      const fd = new FormData();
      fd.append('audio', audioFile);
      fd.append('lyrics', lyrics);
      fd.append('audio_preset', audioPreset);
      fd.append('slowed_speed', String(slowedSpeed));
      fd.append('effect_density', effectDensity);
      fd.append('fps', String(fps));
      fd.append('whisper_model', whisperModel);
      fd.append('skip_whisper', String(skipWhisper));
      fd.append('film_grain', String(overlays.film_grain));
      fd.append('vhs_scanlines', String(overlays.vhs_scanlines));
      fd.append('cold_light_leaks', String(overlays.cold_light_leaks));
      fd.append('letterbox', String(overlays.letterbox));

      const res = await fetch('/api/process', { method: 'POST', body: fd });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(String(data.detail || 'Xử lý âm thanh thất bại'));
      }
      setActiveJobId(String(data.job_id));
      setTimeline(data.timeline as TimelineData);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi kết nối Backend');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRunDemo = async () => {
    setIsProcessing(true);
    setErrorMsg(null);
    setRenderStatus(null);
    try {
      const qs = new URLSearchParams({
        audio_preset: audioPreset,
        effect_density: effectDensity,
        fps: String(fps),
      });
      // Try GET first (works across strict preview proxies), fallback to POST if needed
      let res = await fetch(`/api/demo?${qs.toString()}`);
      if (!res.ok) {
        const fd = new FormData();
        fd.append('audio_preset', audioPreset);
        fd.append('effect_density', effectDensity);
        fd.append('fps', String(fps));
        res = await fetch('/api/demo', { method: 'POST', body: fd });
      }
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(String(data.detail || 'Không thể tạo bản demo'));
      }
      const tl = data.timeline as TimelineData;
      setActiveJobId(String(data.job_id));
      setTimeline({
        ...tl,
        visual: { ...tl.visual, overlays },
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo bản demo');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartRender = async () => {
    if (!activeJobId) {
      setErrorMsg('Hãy bấm "Phân tích & Tạo Preview" hoặc "Demo 14s" trước khi xuất MP4.');
      return;
    }
    setErrorMsg(null);
    try {
      await fetch(`/api/jobs/${activeJobId}/timeline`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(timeline),
      }).catch(() => {});
      const res = await fetch(`/api/jobs/${activeJobId}/render`, { method: 'POST' });
      const data = (await parseJsonSafe(res)) as unknown as RenderStatus & { detail?: string };
      if (!res.ok) {
        throw new Error(data.detail || 'Không thể bắt đầu render');
      }
      setRenderStatus(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi bắt đầu render');
    }
  };

  const isRendering = renderStatus?.status === 'queued' || renderStatus?.status === 'rendering';

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div className="brand">
          <div className="brand-icon">
            <Film size={20} />
          </div>
          <div>
            <h1>CineLyric Studio</h1>
            <p>Dark Cold Cinematic 9:16 Music Video Engine — Local Web App</p>
          </div>
        </div>

        <div className="status-pills">
          <span className={`pill ${health?.ffmpeg ? 'ok' : ''}`}>
            <CheckCircle2 size={14} />
            {health?.ffmpeg ? 'FFmpeg Ready' : 'Đang kết nối Backend...'}
          </span>
          <span className="pill ok">
            <Video size={14} />
            {health
              ? health.video_assets_count > 0
                ? `${health.video_assets_count} video nền miễn phí trong assets/videos/`
                : 'Nền Procedural Dark Cold (assets/videos trống)'
              : 'Đang quét assets...'}
          </span>
        </div>
      </header>

      <main className="studio-grid">
        {/* LEFT COLUMN: Controls */}
        <section className="panel">
          {/* 1. Audio Input */}
          <div className="section-block">
            <div className="section-title">
              <span>1. File nhạc đầu vào (.mp3 / .wav)</span>
              <Music size={15} />
            </div>

            <div
              className={`dropzone ${isDragging ? 'dragging' : ''}`}
              style={{ position: 'relative' }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileSelect(e.dataTransfer.files?.[0]);
              }}
            >
              {/* Full-overlay native file input so clicking anywhere triggers native picker directly */}
              <input
                id="audio-upload-input"
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg,.aac"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  opacity: 0,
                  cursor: 'pointer',
                  zIndex: 2,
                }}
                onChange={(e) => {
                  handleFileSelect(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <Upload size={22} color="#7dd3fc" />
              <div className="dropzone-title">
                {audioFile ? audioFile.name : 'Bấm vào đây hoặc kéo thả file nhạc (.mp3 / .wav)'}
              </div>
              <div className="dropzone-sub">
                {audioFile
                  ? `${(audioFile.size / (1024 * 1024)).toFixed(2)} MB — Sẵn sàng nâng cấp & bắt beat`
                  : 'Hỗ trợ .mp3, .wav, .m4a, .flac — Hoặc bấm "Demo 14s" bên dưới để xem ngay'}
              </div>
            </div>
          </div>

          {/* 2. Optional Vietnamese Lyrics (Forced Alignment) */}
          <div className="section-block">
            <div className="section-title">
              <span>2. Lời bài hát tiếng Việt (Forced Alignment)</span>
              <span style={{ fontSize: 11, color: '#7dd3fc', textTransform: 'none', letterSpacing: 0 }}>
                {lyrics.trim() ? '✓ Khớp chính xác 100% lời đã dán' : 'Để trống = Whisper tự tách lời'}
              </span>
            </div>
            <textarea
              className="textarea"
              placeholder={
                'Dán lời bài hát tiếng Việt (mỗi câu 1 dòng) để Forced Alignment chính xác 100% không sai dấu...\n\nVí dụ:\nĐêm lạnh rơi trên phố vắng ánh đèn mờ\nGió cuốn đi từng ký ức không tên'
              }
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
            />
          </div>

          {/* 3. Audio Mastering Presets */}
          <div className="section-block">
            <div className="section-title">
              <span>3. Audio Enhancement & Mastering (-14 LUFS)</span>
              <Sliders size={15} />
            </div>
            <div className="preset-grid">
              {AUDIO_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={`preset-card ${audioPreset === p.key ? 'active' : ''}`}
                  onClick={() => setAudioPreset(p.key)}
                >
                  <div className="preset-name">{p.name}</div>
                  <div className="preset-desc">{p.desc}</div>
                </button>
              ))}
            </div>

            {audioPreset === 'slowed_reverb' && (
              <div style={{ marginTop: 12 }}>
                <label style={{ fontSize: 12, color: '#bae6fd', display: 'block', marginBottom: 4 }}>
                  Tốc độ Slowed: <strong>{slowedSpeed.toFixed(2)}x</strong> (tự động đồng bộ lại timestamps)
                </label>
                <input
                  type="range"
                  min={0.88}
                  max={0.92}
                  step={0.01}
                  value={slowedSpeed}
                  onChange={(e) => setSlowedSpeed(parseFloat(e.target.value))}
                  style={{ width: '100%', accentColor: '#38bdf8' }}
                />
              </div>
            )}
          </div>

          {/* 4. Visual Style, Overlays & Render Settings */}
          <div className="section-block">
            <div className="section-title">
              <span>4. Mật độ hiệu ứng & Lớp phủ chất phim</span>
              <Sparkles size={15} />
            </div>

            <div className="control-row" style={{ marginBottom: 12 }}>
              <div className="field">
                <label>Mật độ hiệu ứng</label>
                <select
                  className="select-input"
                  value={effectDensity}
                  onChange={(e) => {
                    const val = e.target.value as EffectDensity;
                    setEffectDensity(val);
                    applyLiveTimelinePatch({ effect_density: val });
                  }}
                >
                  <option value="subtle">Nhẹ nhàng (Subtle)</option>
                  <option value="balanced">Cân bằng (Balanced)</option>
                  <option value="intense">Mạnh / Drop cao (Intense)</option>
                </select>
              </div>

              <div className="field">
                <label>Khung hình (FPS)</label>
                <select
                  className="select-input"
                  value={fps}
                  onChange={(e) => {
                    const val = Number(e.target.value) as 30 | 60;
                    setFps(val);
                    applyLiveTimelinePatch({}, val);
                  }}
                >
                  <option value={30}>30 fps (Nhanh)</option>
                  <option value={60}>60 fps (Siêu mượt)</option>
                </select>
              </div>

              <div className="field">
                <label>Whisper Model</label>
                <select
                  className="select-input"
                  value={whisperModel}
                  onChange={(e) => setWhisperModel(e.target.value as 'base' | 'small' | 'medium')}
                >
                  <option value="base">base (Nhanh)</option>
                  <option value="small">small (Khuyên dùng)</option>
                  <option value="medium">medium (Chuẩn nhất)</option>
                </select>
              </div>
            </div>

            <div className="toggle-grid">
              {(
                [
                  ['film_grain', 'Film Grain 35mm'],
                  ['vhs_scanlines', 'VHS / Scanlines'],
                  ['cold_light_leaks', 'Cold Light Leaks'],
                  ['letterbox', 'Viền đen Letterbox'],
                ] as Array<[keyof OverlaySettings, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`toggle-chip ${overlays[key] ? 'on' : ''}`}
                  onClick={() => toggleOverlay(key)}
                >
                  <span>{label}</span>
                  <span>{overlays[key] ? 'BẬT' : 'TẮT'}</span>
                </button>
              ))}
            </div>

            {timeline.video_segments.length > 0 && (
              <button
                type="button"
                className={`toggle-chip ${!timeline.visual.use_procedural_bg ? 'on' : ''}`}
                style={{ width: '100%', marginTop: 8 }}
                onClick={toggleBackgroundMode}
              >
                <span>Nguồn nền: {timeline.visual.use_procedural_bg ? 'Procedural Sương khói' : 'Video thực tế (Mixkit)'}</span>
                <span>ĐỔI NỀN</span>
              </button>
            )}

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginTop: 12,
                fontSize: 12,
                color: '#8fa8be',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={skipWhisper}
                onChange={(e) => setSkipWhisper(e.target.checked)}
                style={{ accentColor: '#38bdf8' }}
              />
              Chế độ test nhanh theo nhịp (bỏ qua tải model Whisper, dùng chia nhịp tự động cho lời đã dán)
            </label>
          </div>

          {errorMsg && <div className="alert-error">{errorMsg}</div>}

          <div className="actions-row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={isProcessing}
              onClick={handleProcessAudio}
            >
              {isProcessing ? <Loader2 size={16} /> : <Sparkles size={16} />}
              {isProcessing ? 'Đang xử lý nhạc & khớp lời...' : 'Phân tích & Tạo Preview'}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={isProcessing}
              onClick={handleRunDemo}
              title="Tạo ngay track 14s có beat, nhạc & lời tiếng Việt trên nền video thật"
            >
              Demo 14s
            </button>
          </div>
        </section>

        {/* RIGHT COLUMN: Live 9:16 Remotion Preview & MP4 Export */}
        <section className="panel preview-panel">
          <div className="section-title" style={{ width: '100%', marginBottom: 0 }}>
            <span>Preview trực tiếp (9:16 • 1080×1920)</span>
            <span style={{ fontSize: 11, color: '#7dd3fc', textTransform: 'none' }}>
              {activeJobId ? `Job: ${activeJobId}` : 'Video mẫu (4 cảnh Mixkit)'}
            </span>
          </div>

          <PreviewPlayer timeline={timeline} />

          <div style={{ width: '100%', marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-render"
              disabled={!activeJobId || isRendering || isProcessing}
              onClick={handleStartRender}
            >
              {isRendering ? <Loader2 size={17} /> : <Film size={17} />}
              {isRendering
                ? `Đang xuất MP4 (${renderStatus?.progress ?? 0}%)...`
                : 'Xuất Video MP4 (1080×1920)'}
            </button>

            {renderStatus && renderStatus.status !== 'idle' && (
              <div style={{ marginTop: 12 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: '#bae6fd',
                    marginBottom: 6,
                  }}
                >
                  <span>{renderStatus.message}</span>
                  <span>{renderStatus.progress}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${renderStatus.progress}%` }} />
                </div>

                {renderStatus.status === 'completed' && renderStatus.output_url && (
                  <a
                    href={renderStatus.output_url}
                    download={`cinelyric_${activeJobId}.mp4`}
                    className="btn btn-secondary"
                    style={{ width: '100%', marginTop: 12, textDecoration: 'none' }}
                  >
                    <Download size={16} />
                    Tải xuống video MP4 hoàn chỉnh
                  </a>
                )}

                {renderStatus.status === 'failed' && renderStatus.error && (
                  <div className="alert-error">{renderStatus.error}</div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
