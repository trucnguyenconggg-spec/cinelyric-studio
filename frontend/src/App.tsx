import {
  Download,
  Film,
  Headphones,
  Loader2,
  Music,
  Pause,
  Play,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Upload,
  Video,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SURROUND_PRESETS,
  SurroundAudioEngine,
  analyzeAudioBuffer,
  createBuiltInDemoBuffer,
  type AudioAnalysis,
  type SurroundPreset,
} from './engine/audioEngine';
import {
  CANVAS_H,
  CANVAS_W,
  VIDEO_CLIP_FILES,
  createGrainTexture,
  renderCinematicFrame,
} from './engine/canvasRenderer';
import {
  COLOR_MOODS,
  DEFAULT_VIETNAMESE_LYRICS,
  FILM_TEXTURE_LABELS,
  VISUALIZER_LABELS,
  generateRandomMix,
  parseLyricsToCues,
  type ColorMood,
  type FilmTextureMode,
  type HookStyle,
  type RandomMixConfig,
  type VisualizerStyle,
} from './engine/lyricParser';

export const App: React.FC = () => {
  const [trackName, setTrackName] = useState('Đêm Lạnh Điện Ảnh (Nhạc mẫu)');
  const [hookTitle, setHookTitle] = useState('Đêm Lạnh Điện Ảnh');
  const [hookSubtitle, setHookSubtitle] = useState('DARK COLD EDITION');
  const [lyrics, setLyrics] = useState(DEFAULT_VIETNAMESE_LYRICS);

  const [surroundPreset, setSurroundPreset] = useState<SurroundPreset>('surround_cinema');
  const [mix, setMix] = useState<RandomMixConfig>(() => generateRandomMix(2026));
  const [showSafeZone, setShowSafeZone] = useState(false);

  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [exportExt, setExportExt] = useState<'mp4' | 'webm'>('webm');
  const [videosReadyCount, setVideosReadyCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioEngineRef = useRef<SurroundAudioEngine | null>(null);
  const videoElemsRef = useRef<HTMLVideoElement[]>([]);
  const grainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const previewTimeRef = useRef<number>(0);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer>>(new Uint8Array(128));
  const isExportingRef = useRef(false);

  const getAudioEngine = () => {
    if (!audioEngineRef.current) {
      audioEngineRef.current = new SurroundAudioEngine();
    }
    return audioEngineRef.current;
  };

  // Preload 8 sharp 9:16 Dark Cold Cinematic clips & grain texture once
  useEffect(() => {
    grainCanvasRef.current = createGrainTexture();
    const elems: HTMLVideoElement[] = VIDEO_CLIP_FILES.map((src) => {
      const v = document.createElement('video');
      v.src = src;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.setAttribute('playsinline', 'true');
      v.setAttribute('webkit-playsinline', 'true');
      v.onloadeddata = () => {
        setVideosReadyCount((c) => Math.min(VIDEO_CLIP_FILES.length, c + 1));
      };
      v.load();
      return v;
    });
    videoElemsRef.current = elems;

    // Load built-in 18s atmospheric demo buffer immediately so Preview works right away
    const engine = getAudioEngine();
    setAudioBuffer(createBuiltInDemoBuffer(engine.ctx));

    return () => {
      cancelAnimationFrame(rafRef.current);
      engine.stop();
      elems.forEach((v) => {
        v.pause();
        v.src = '';
      });
    };
  }, []);

  const currentRate = useMemo(() => {
    return SURROUND_PRESETS.find((p) => p.key === surroundPreset)?.rate ?? 1.0;
  }, [surroundPreset]);

  // Offline energy/chorus analysis & smooth micro scene cuts
  const analysis: AudioAnalysis = useMemo(() => {
    if (!audioBuffer) {
      return {
        duration: 18,
        energyCurve: new Array(180).fill(0.5),
        highEnergyRegions: [{ start: 8, end: 15 }],
        sceneCuts: [
          { index: 0, start: 0, end: 3.2, isHighEnergy: false, videoIndex: 0, clipOffset: 0 },
          { index: 1, start: 3.2, end: 7.0, isHighEnergy: false, videoIndex: 1, clipOffset: 1 },
          { index: 2, start: 7.0, end: 9.8, isHighEnergy: true, videoIndex: 2, clipOffset: 0.5 },
          { index: 3, start: 9.8, end: 12.6, isHighEnergy: true, videoIndex: 3, clipOffset: 1.5 },
          { index: 4, start: 12.6, end: 15.2, isHighEnergy: true, videoIndex: 4, clipOffset: 0.8 },
          { index: 5, start: 15.2, end: 18.0, isHighEnergy: false, videoIndex: 5, clipOffset: 0.4 },
        ],
      };
    }
    return analyzeAudioBuffer(audioBuffer, currentRate, VIDEO_CLIP_FILES.length, mix.seed);
  }, [audioBuffer, currentRate, mix.seed]);

  // Parsed Vietnamese lyric cues with 7 smooth alternating styles
  const phrases = useMemo(() => {
    return parseLyricsToCues(lyrics, analysis.duration, analysis.energyCurve, mix.seed);
  }, [lyrics, analysis.duration, analysis.energyCurve, mix.seed]);

  // Continuous Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tick = () => {
      const engine = audioEngineRef.current;
      let t = previewTimeRef.current;

      if (engine && engine.isPlaying()) {
        t = engine.getCurrentTime(analysis.duration);
        previewTimeRef.current = t;
        engine.getFrequencyData(freqDataRef.current);

        if (isExportingRef.current && analysis.duration > 0) {
          setExportProgress(Math.min(99, Math.round((t / analysis.duration) * 100)));
        }
      } else {
        freqDataRef.current.fill(0);
      }

      if (grainCanvasRef.current) {
        renderCinematicFrame({
          ctx,
          timeSec: t,
          analysis,
          phrases,
          mix,
          hookTitle,
          hookSubtitle,
          videos: videoElemsRef.current,
          freqData: freqDataRef.current,
          showSafeZoneGuide: showSafeZone && !isExportingRef.current,
          grainCanvas: grainCanvasRef.current,
        });
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [analysis, phrases, mix, hookTitle, hookSubtitle, showSafeZone]);

  const startAllVideos = () => {
    videoElemsRef.current.forEach((v) => {
      if (v.paused) {
        v.play().catch(() => {});
      }
    });
  };

  const pauseAllVideos = () => {
    videoElemsRef.current.forEach((v) => {
      if (!v.paused) v.pause();
    });
  };

  const handleTogglePlay = async () => {
    if (!audioBuffer || isExporting) return;
    const engine = getAudioEngine();
    if (engine.isPlaying()) {
      engine.pause(analysis.duration);
      pauseAllVideos();
      setIsPlaying(false);
    } else {
      startAllVideos();
      const startAt = previewTimeRef.current >= analysis.duration - 0.3 ? 0 : previewTimeRef.current;
      await engine.play(audioBuffer, surroundPreset, startAt, () => {
        setIsPlaying(false);
        pauseAllVideos();
        previewTimeRef.current = 0;
      });
      setIsPlaying(true);
    }
  };

  // Switch surround preset seamlessly if currently playing
  const handleSelectSurround = async (preset: SurroundPreset) => {
    setSurroundPreset(preset);
    const engine = audioEngineRef.current;
    if (engine && engine.isPlaying() && audioBuffer) {
      const t = engine.getCurrentTime(analysis.duration);
      await engine.play(audioBuffer, preset, t, () => {
        setIsPlaying(false);
        pauseAllVideos();
      });
    }
  };

  const handleAudioUpload = async (file: File | undefined) => {
    if (!file) return;
    setIsLoadingAudio(true);
    setErrorMsg(null);
    setExportUrl(null);
    try {
      const engine = getAudioEngine();
      engine.stop();
      setIsPlaying(false);
      previewTimeRef.current = 0;

      const arrayBuf = await file.arrayBuffer();
      const decoded = await engine.ctx.decodeAudioData(arrayBuf.slice(0));
      setAudioBuffer(decoded);

      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTrackName(file.name);
      if (cleanTitle) setHookTitle(cleanTitle);

      // Automatically generate a fresh random cinematic mix on every new song upload!
      setMix(generateRandomMix());
    } catch {
      setErrorMsg('Không đọc được file âm thanh này. Hãy thử file .mp3, .wav hoặc .m4a chuẩn.');
    } finally {
      setIsLoadingAudio(false);
    }
  };

  const handleRandomizeMix = () => {
    setMix(generateRandomMix());
    previewTimeRef.current = 0;
    const engine = audioEngineRef.current;
    if (engine && engine.isPlaying() && audioBuffer) {
      engine.play(audioBuffer, surroundPreset, 0, () => {
        setIsPlaying(false);
        pauseAllVideos();
      });
    }
  };

  /**
   * Direct Client-Side Video + Spatial Surround Audio Export via Canvas captureStream + MediaRecorder.
   * Works on mobile & desktop without any backend server!
   */
  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !audioBuffer || isExporting) return;

    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setErrorMsg('Trình duyệt của bạn chưa hỗ trợ quay Canvas trực tiếp. Hãy mở bằng Chrome hoặc Safari bản mới nhất.');
      return;
    }

    setErrorMsg(null);
    setExportUrl(null);
    setIsExporting(true);
    isExportingRef.current = true;
    setExportProgress(1);

    try {
      const engine = getAudioEngine();
      engine.stop();
      previewTimeRef.current = 0;
      startAllVideos();

      // Sync video playback starts cleanly
      videoElemsRef.current.forEach((v) => {
        try {
          v.currentTime = 0;
        } catch {
          // ignore
        }
      });

      const canvasStream = canvas.captureStream(30);
      const audioTracks = engine.streamDestination.stream.getAudioTracks();
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioTracks,
      ]);

      // Prefer MP4 on Safari/iOS/modern Chrome, fallback to WebM VP9/VP8
      const mimeCandidates = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      const ext: 'mp4' | 'webm' = chosenMime.includes('mp4') ? 'mp4' : 'webm';
      setExportExt(ext);

      const recorder = new MediaRecorder(
        combinedStream,
        chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: 4_500_000 } : { videoBitsPerSecond: 4_500_000 }
      );

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const stopPromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: chosenMime || 'video/webm' }));
        };
      });

      recorder.start(250);
      setIsPlaying(true);

      await engine.play(audioBuffer, surroundPreset, 0, () => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      });

      const blob = await stopPromise;
      const url = URL.createObjectURL(blob);
      setExportUrl(url);
      setExportProgress(100);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi trong quá trình xuất video.');
    } finally {
      isExportingRef.current = false;
      setIsExporting(false);
      setIsPlaying(false);
      pauseAllVideos();
    }
  };

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div className="brand">
          <div className="brand-icon">
            <Film size={20} />
          </div>
          <div>
            <h1>CineLyric Studio</h1>
            <p>Dark Cold Cinematic 9:16 • Chạy trực tiếp trên điện thoại & web</p>
          </div>
        </div>
        <span className="badge">
          <Video size={13} />
          {videosReadyCount}/{VIDEO_CLIP_FILES.length} video 9:16 sắc nét sẵn sàng
        </span>
      </header>

      <main className="studio-grid">
        {/* TOP / LEFT ON MOBILE: Live 9:16 Cinema Preview & Export */}
        <section className="panel preview-panel">
          <div className="section-title" style={{ width: '100%', marginBottom: 0 }}>
            <span>Xem trước 9:16 (An toàn TikTok/Reels)</span>
            <span style={{ fontSize: 11, color: '#7dd3fc', textTransform: 'none' }}>
              {COLOR_MOODS[mix.colorMood].name}
            </span>
          </div>

          <div className="phone-frame">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="phone-canvas"
            />
          </div>

          <div className="preview-controls">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!audioBuffer || isExporting}
              onClick={handleTogglePlay}
            >
              {isPlaying ? <Pause size={15} /> : <Play size={15} />}
              {isPlaying ? 'Tạm dừng' : 'Phát thử'}
            </button>

            <button
              type="button"
              className="btn btn-shuffle"
              disabled={isExporting}
              onClick={handleRandomizeMix}
            >
              <Shuffle size={15} />
              Trộn ngẫu nhiên
            </button>
          </div>

          <div className="meta-strip">
            <div className="meta-box">
              <div className="meta-label">Độ dài</div>
              <div className="meta-val">{analysis.duration.toFixed(1)}s</div>
            </div>
            <div className="meta-box">
              <div className="meta-label">Đoạn cắt</div>
              <div className="meta-val">{analysis.sceneCuts.length} cảnh mượt</div>
            </div>
            <div className="meta-box">
              <div className="meta-label">Cao trào</div>
              <div className="meta-val">{analysis.highEnergyRegions.length} đoạn</div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-render"
            disabled={!audioBuffer || isExporting || isLoadingAudio}
            onClick={handleExportVideo}
          >
            {isExporting ? <Loader2 size={16} /> : <Film size={16} />}
            {isExporting
              ? `Đang xuất video kèm âm thanh vòm (${exportProgress}%)...`
              : 'Xuất Video 9:16 trực tiếp'}
          </button>

          {isExporting && (
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${exportProgress}%` }} />
            </div>
          )}

          {exportUrl && (
            <a
              href={exportUrl}
              download={`CineLyric_${hookTitle.replace(/\s+/g, '_') || 'DarkCold'}.${exportExt}`}
              className="btn btn-primary"
              style={{ width: '100%', maxWidth: 340, textDecoration: 'none' }}
            >
              <Download size={16} />
              Tải video thành phẩm (.{exportExt.toUpperCase()}) về máy
            </a>
          )}

          {!exportUrl && !isExporting && (
            <div className="alert-info">
              Bấm <strong>Trộn ngẫu nhiên</strong> để đổi màu phim, thứ tự 8 clip, kiểu chữ & sóng nhạc dưới tức thì!
            </div>
          )}
        </section>

        {/* CONTROLS COLUMN: Music, Hook 3s, Lyrics, Surround Audio, Visual Mix */}
        <section className="panel">
          {/* 1. Music Upload */}
          <div className="section-block">
            <div className="section-title">
              <span>1. Chèn nhạc từ máy / điện thoại</span>
              <Music size={14} />
            </div>
            <div className="dropzone">
              <input
                id="audio-upload-input"
                type="file"
                accept="audio/*,video/mp4,.mp3,.wav,.m4a,.aac,.ogg"
                className="dropzone-input"
                onChange={(e) => {
                  handleAudioUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <Upload size={20} color="#7dd3fc" />
              <div className="dropzone-title">
                {isLoadingAudio ? 'Đang giải mã & phân tích cao trào...' : trackName}
              </div>
              <div className="dropzone-sub">
                Chạm vào đây để chọn file .mp3 / .wav / .m4a (tự động trộn phong cách mới)
              </div>
            </div>
            {errorMsg && <div className="alert-error">{errorMsg}</div>}
          </div>

          {/* 2. Hook 3s Đầu */}
          <div className="section-block">
            <div className="section-title">
              <span>2. Hook 3 giây đầu (Vùng an toàn Social)</span>
              <Sparkles size={14} />
            </div>
            <div className="grid-2" style={{ marginBottom: 8 }}>
              <div className="field">
                <label>Tiêu đề Hook 3s đầu</label>
                <input
                  type="text"
                  className="input-text"
                  value={hookTitle}
                  onChange={(e) => setHookTitle(e.target.value)}
                  placeholder="Nhập câu mở đầu ấn tượng..."
                />
              </div>
              <div className="field">
                <label>Hiệu ứng Hook</label>
                <select
                  className="select-input"
                  value={mix.hookStyle}
                  onChange={(e) => setMix((m) => ({ ...m, hookStyle: e.target.value as HookStyle }))}
                >
                  <option value="zoom_fade">Mờ dần & Phóng nhẹ</option>
                  <option value="push_reveal">Đẩy lên mượt mà</option>
                  <option value="soft_bounce">Nảy nhẹ nổi bật</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label>Dòng phụ nhỏ phía trên Hook</label>
              <input
                type="text"
                className="input-text"
                value={hookSubtitle}
                onChange={(e) => setHookSubtitle(e.target.value)}
                placeholder="VD: DARK COLD EDITION"
              />
            </div>
          </div>

          {/* 3. Vietnamese Lyrics */}
          <div className="section-block">
            <div className="section-title">
              <span>3. Dán lời bài hát tiếng Việt</span>
              <span style={{ fontSize: 10.5, color: '#7dd3fc', textTransform: 'none' }}>
                Hỗ trợ lời thường hoặc [00:12.5] LRC
              </span>
            </div>
            <textarea
              className="textarea"
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              placeholder="Mỗi câu hát 1 dòng — tự động chia nhịp sau Hook 3s và đổi 7 kiểu chữ mượt mà..."
            />
          </div>

          {/* 4. Spatial Surround Audio */}
          <div className="section-block">
            <div className="section-title">
              <span>4. Nâng cấp Âm thanh vòm (Surround 3D / 8D)</span>
              <Headphones size={14} />
            </div>
            <div className="preset-list">
              {SURROUND_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={`preset-card ${surroundPreset === p.key ? 'active' : ''}`}
                  onClick={() => handleSelectSurround(p.key)}
                >
                  <div className="preset-name">{p.name}</div>
                  <div className="preset-desc">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 5. Bottom Music Visualizer, Film Grain & Color Mood */}
          <div className="section-block">
            <div className="section-title">
              <span>5. Sóng nhạc ở dưới, Nhiễu phim & Tông màu</span>
              <ShieldCheck size={14} />
            </div>
            <div className="grid-2" style={{ marginBottom: 8 }}>
              <div className="field">
                <label>Hiệu ứng nghe nhạc ở dưới</label>
                <select
                  className="select-input"
                  value={mix.visualizer}
                  onChange={(e) => setMix((m) => ({ ...m, visualizer: e.target.value as VisualizerStyle }))}
                >
                  {Object.entries(VISUALIZER_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Chế độ nhiễu phim & ánh sáng</label>
                <select
                  className="select-input"
                  value={mix.filmTexture}
                  onChange={(e) => setMix((m) => ({ ...m, filmTexture: e.target.value as FilmTextureMode }))}
                >
                  {Object.entries(FILM_TEXTURE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Tông màu Tối lạnh</label>
                <select
                  className="select-input"
                  value={mix.colorMood}
                  onChange={(e) => setMix((m) => ({ ...m, colorMood: e.target.value as ColorMood }))}
                >
                  {Object.entries(COLOR_MOODS).map(([k, val]) => (
                    <option key={k} value={k}>
                      {val.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Khung vùng an toàn Social</label>
                <button
                  type="button"
                  className={`toggle-chip ${showSafeZone ? 'on' : ''}`}
                  onClick={() => setShowSafeZone((v) => !v)}
                >
                  <span>Hiện khung Safe Zone</span>
                  <span>{showSafeZone ? 'BẬT' : 'TẮT'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
