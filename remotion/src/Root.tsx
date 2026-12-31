import React from 'react';
import { Composition } from 'remotion';
import { CineLyricVideo } from './CineLyricVideo';
import { EditorialVideo } from './editorial/EditorialVideo';
import { EDITORIAL_FRAME, type EditorialConfig } from './editorial/types';
import { DEFAULT_DEMO_TIMELINE } from './types/timeline';

const DEFAULT_EDITORIAL_CONFIG: EditorialConfig = {
  song_title: 'TRĂNG THANH SÔNG YÊN',
  artist_name: 'CỔ PHONG HIỆN ĐẠI',
  duration: 17.264,
  fps: 30,
  width: 1080,
  height: 1920,
  audioFile: 'editorial/audio_master.m4a',
  audioReactive: { sample_rate_hz: 30, bass: [0.4], vocal: [0.4] },
  cues: [],
  debugSafeZone: false,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Fixed 9:16 (1080x1920) Editorial Cổ Phong Hiện Đại Composition */}
      <Composition
        id="Editorial9x16"
        component={EditorialVideo}
        width={EDITORIAL_FRAME.WIDTH}
        height={EDITORIAL_FRAME.HEIGHT}
        fps={30}
        durationInFrames={518}
        defaultProps={{
          config: DEFAULT_EDITORIAL_CONFIG,
        }}
        calculateMetadata={({ props }) => {
          const cfg = props.config || DEFAULT_EDITORIAL_CONFIG;
          const fps = cfg.fps === 60 ? 60 : 30;
          const durationInFrames = Math.max(fps, Math.ceil((cfg.duration || 10) * fps));
          return {
            fps,
            // Hard-locked to 9:16 vertical 1080x1920 — never allows 16:9
            width: EDITORIAL_FRAME.WIDTH,
            height: EDITORIAL_FRAME.HEIGHT,
            durationInFrames,
          };
        }}
      />

      <Composition
        id="CineLyric9x16"
        component={CineLyricVideo}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={360}
        defaultProps={{
          timeline: DEFAULT_DEMO_TIMELINE,
        }}
        calculateMetadata={({ props }) => {
          const tl = props.timeline || DEFAULT_DEMO_TIMELINE;
          const fps = tl.fps === 60 ? 60 : 30;
          const durationInFrames = Math.max(fps, Math.ceil((tl.duration || 10) * fps));
          return {
            fps,
            width: 1080,
            height: 1920,
            durationInFrames,
          };
        }}
      />
    </>
  );
};
