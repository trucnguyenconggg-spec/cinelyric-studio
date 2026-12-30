import { Player, type PlayerRef } from '@remotion/player';
import { Pause, Play } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { CineLyricVideo } from '@remotion-src/CineLyricVideo';
import type { TimelineData } from '@remotion-src/types/timeline';

interface PreviewPlayerProps {
  timeline: TimelineData;
}

const STYLE_LABELS: Record<string, string> = {
  cinematic_fade_blur: 'Fade & Blur',
  hero_keyword_mix: 'Hero Keyword',
  karaoke_glow: 'Karaoke Glow',
  glitch_impact: 'Glitch Impact',
  stacked_minimalist: 'Stacked Minimal',
};

export const PreviewPlayer: React.FC<PreviewPlayerProps> = ({ timeline }) => {
  const fps = timeline.fps === 60 ? 60 : 30;
  const durationInFrames = Math.max(fps, Math.ceil((timeline.duration || 10) * fps));
  const playerRef = useRef<PlayerRef | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const inputProps = useMemo(() => ({ timeline }), [timeline]);

  const handleTogglePlay = () => {
    const player = playerRef.current;
    if (!player) return;
    if (player.isPlaying()) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div className="phone-frame">
        <Player
          ref={playerRef}
          key={`${timeline.job_id}-${fps}-${durationInFrames}-${timeline.visual.use_procedural_bg}`}
          component={CineLyricVideo}
          inputProps={inputProps}
          durationInFrames={durationInFrames}
          compositionWidth={1080}
          compositionHeight={1920}
          fps={fps}
          controls
          loop
          style={{
            width: '100%',
            height: '100%',
          }}
        />
      </div>

      {/* Explicit Play / Pause Preview CTA */}
      <button
        type="button"
        className="btn btn-secondary"
        style={{ width: '100%', maxWidth: 340 }}
        onClick={handleTogglePlay}
      >
        {isPlaying ? <Pause size={15} /> : <Play size={15} />}
        {isPlaying ? 'Tạm dừng xem trước' : 'Phát xem trước Video Demo'}
      </button>

      {/* Live Timeline Stats */}
      <div className="meta-strip">
        <div className="meta-box">
          <div className="meta-label">Tempo</div>
          <div className="meta-val">{Math.round(timeline.audio.tempo)} BPM</div>
        </div>
        <div className="meta-box">
          <div className="meta-label">Độ dài</div>
          <div className="meta-val">{timeline.duration.toFixed(1)}s</div>
        </div>
        <div className="meta-box">
          <div className="meta-label">Video nền</div>
          <div className="meta-val">
            {timeline.visual.use_procedural_bg ? 'Procedural' : `${timeline.video_segments.length} cảnh`}
          </div>
        </div>
        <div className="meta-box">
          <div className="meta-label">Câu hát</div>
          <div className="meta-val">{timeline.phrases.length}</div>
        </div>
      </div>

      {/* Assigned Typography Style Preview List */}
      {timeline.phrases.length > 0 && (
        <div className="phrase-list">
          {timeline.phrases.map((p) => (
            <div key={p.id} className="phrase-row">
              <span
                style={{
                  color: '#dbeafe',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ color: '#64748b', marginRight: 8 }}>{p.start.toFixed(1)}s</span>
                {p.text}
              </span>
              <span className="style-tag">
                {p.is_drop ? '⚡ ' : ''}
                {STYLE_LABELS[p.style] || p.style}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
