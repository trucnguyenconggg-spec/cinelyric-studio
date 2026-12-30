import React from 'react';
import { AbsoluteFill, Audio, useCurrentFrame, useVideoConfig } from 'remotion';
import { BackgroundLayer } from './components/BackgroundLayer';
import { ColorGrading } from './components/ColorGrading';
import { CinematicLetterbox } from './components/overlays/CinematicLetterbox';
import { ColdLightLeaks } from './components/overlays/ColdLightLeaks';
import { FilmGrain } from './components/overlays/FilmGrain';
import { VhsScanlines } from './components/overlays/VhsScanlines';
import { LyricLayer } from './components/typography/LyricLayer';
import { getBeatPulse, getEnergyAtTime, isDropAtTime } from './engine/styleEngine';
import { FONTS } from './styles/fonts';
import type { CineLyricProps } from './types/timeline';

export const CineLyricVideo: React.FC<CineLyricProps> = ({ timeline }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const timeSec = frame / fps;

  const energy = getEnergyAtTime(timeline, timeSec);
  const beatPulse = getBeatPulse(timeline.beats, timeSec);
  const isDrop = isDropAtTime(timeline, timeSec);
  const overlays = timeline.visual.overlays;

  const progressPct = Math.min(100, Math.max(0, (frame / Math.max(1, durationInFrames - 1)) * 100));

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#02050a',
        fontFamily: FONTS.sans,
        overflow: 'hidden',
      }}
    >
      {/* Mastered Audio Track */}
      {timeline.audio.url ? <Audio src={timeline.audio.url} /> : null}

      {/* Background (Video Clips or Procedural Dark Cold Fallback) + Unified Color Grading */}
      <ColorGrading grading={timeline.visual.grading} beatPulse={beatPulse}>
        <BackgroundLayer
          timeline={timeline}
          energy={energy}
          beatPulse={beatPulse}
          isDrop={isDrop}
        />
      </ColorGrading>

      {/* Cold Light Leaks & Atmospheric Dust behind lyrics */}
      {overlays.cold_light_leaks && <ColdLightLeaks energy={energy} beatPulse={beatPulse} />}

      {/* Kinetic Typography Layer (5 alternating styles) */}
      <LyricLayer timeline={timeline} beatPulse={beatPulse} />

      {/* Subtle VHS / Scanlines */}
      {overlays.vhs_scanlines && <VhsScanlines isDrop={isDrop} beatPulse={beatPulse} />}

      {/* Animated 35mm Film Grain */}
      {overlays.film_grain && <FilmGrain opacity={0.08} />}

      {/* Optional Cinematic Letterbox */}
      {overlays.letterbox && <CinematicLetterbox title={timeline.title} />}

      {/* Ultra-minimal cinematic timeline hairline at bottom */}
      <div
        style={{
          position: 'absolute',
          left: 88,
          right: 88,
          bottom: overlays.letterbox ? 68 : 84,
          height: 2,
          backgroundColor: 'rgba(186, 230, 253, 0.12)',
          borderRadius: 2,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            width: `${progressPct.toFixed(2)}%`,
            height: '100%',
            background:
              'linear-gradient(90deg, rgba(56, 189, 248, 0.45), rgba(224, 242, 254, 0.88))',
            boxShadow: '0 0 12px rgba(125, 211, 252, 0.7)',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
