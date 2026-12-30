import React from 'react';
import { Composition } from 'remotion';
import { CineLyricVideo } from './CineLyricVideo';
import { DEFAULT_DEMO_TIMELINE, type CineLyricProps } from './types/timeline';

export const RemotionRoot: React.FC = () => {
  return (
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
          width: tl.width || 1080,
          height: tl.height || 1920,
          durationInFrames,
        };
      }}
    />
  );
};
