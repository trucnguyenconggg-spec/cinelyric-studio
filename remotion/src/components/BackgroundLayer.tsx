import React from 'react';
import {
  AbsoluteFill,
  OffthreadVideo,
  Sequence,
  Video,
  getRemotionEnvironment,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { getActiveSceneCut, getDensityMultiplier } from '../engine/styleEngine';
import type { TimelineData } from '../types/timeline';
import { ProceduralBackground } from './ProceduralBackground';

interface BackgroundLayerProps {
  timeline: TimelineData;
  energy: number;
  beatPulse: number;
  isDrop: boolean;
}

/**
 * Manages background footage from assets/videos/ (or seamless Procedural fallback)
 * with beat-synced transitions: Hard Cut, Beat Pump Zoom, Flash Cut, Cross-dissolve.
 */
export const BackgroundLayer: React.FC<BackgroundLayerProps> = ({
  timeline,
  energy,
  beatPulse,
  isDrop,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeSec = frame / fps;
  const densityMult = getDensityMultiplier(timeline.visual.effect_density);
  const { isRendering } = getRemotionEnvironment();

  const { cut, elapsed } = getActiveSceneCut(timeline.scene_cuts, timeSec);
  const sceneIndex = cut ? cut.index : 0;
  const transition = cut ? cut.transition : 'none';

  // Beat Pump & subtle Ken Burns motion
  const beatZoom = beatPulse * (isDrop ? 0.048 : 0.022) * densityMult;
  const slowKenBurns = 1.03 + Math.sin(timeSec * 0.25 + sceneIndex) * 0.025;

  let transitionZoom = 0;
  let flashOpacity = 0;
  let crossFadeIn = 1;

  if (transition === 'beat_pump' && elapsed < 0.35) {
    transitionZoom = interpolate(elapsed, [0, 0.08, 0.35], [0.09 * densityMult, 0.03 * densityMult, 0], {
      extrapolateRight: 'clamp',
    });
  } else if (transition === 'flash_cut' && elapsed < 0.24) {
    flashOpacity = interpolate(elapsed, [0, 0.04, 0.24], [0.55 * densityMult, 0.42 * densityMult, 0], {
      extrapolateRight: 'clamp',
    });
  } else if (transition === 'cross_dissolve' && elapsed < 0.55) {
    crossFadeIn = interpolate(elapsed, [0, 0.55], [0.25, 1], {
      extrapolateRight: 'clamp',
    });
  }

  const totalScale = slowKenBurns + beatZoom + transitionZoom;
  const driftX = Math.sin(timeSec * 0.3 + sceneIndex * 1.4) * 14;
  const driftY = Math.cos(timeSec * 0.24 + sceneIndex) * 10;

  const useProcedural =
    timeline.visual.use_procedural_bg || !timeline.video_segments || timeline.video_segments.length === 0;

  const VideoComponent = isRendering ? OffthreadVideo : Video;

  return (
    <AbsoluteFill style={{ backgroundColor: '#02050a', overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          transform: `translate3d(${driftX.toFixed(1)}px, ${driftY.toFixed(1)}px, 0) scale(${totalScale.toFixed(4)})`,
          opacity: crossFadeIn,
          transformOrigin: 'center center',
        }}
      >
        {useProcedural ? (
          <ProceduralBackground
            energy={energy}
            beatPulse={beatPulse}
            isDrop={isDrop}
            sceneIndex={sceneIndex}
          />
        ) : (
          timeline.video_segments.map((seg) => {
            const fromFrame = Math.max(0, Math.round(seg.start * fps));
            const durationFrames = Math.max(1, Math.round((seg.end - seg.start) * fps));
            const startFromFrame = Math.max(0, Math.round(seg.clip_start * fps));
            return (
              <Sequence key={seg.index} from={fromFrame} durationInFrames={durationFrames}>
                <AbsoluteFill>
                  <VideoComponent
                    src={seg.video_url}
                    startFrom={startFromFrame}
                    muted
                    loop={seg.loop}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />
                </AbsoluteFill>
              </Sequence>
            );
          })
        )}
      </AbsoluteFill>

      {/* Cold Cinematic Flash Transition overlay on beat drops */}
      {flashOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(210, 238, 255, 0.92), rgba(14, 34, 54, 0.65))',
            opacity: flashOpacity,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}
    </AbsoluteFill>
  );
};
