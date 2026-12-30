import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { seededRandom } from '../../engine/styleEngine';

interface FilmGrainProps {
  opacity?: number;
}

/**
 * Animated 35mm Film Grain using deterministic SVG fractal noise shifted per frame.
 * Zero external video files required.
 */
export const FilmGrain: React.FC<FilmGrainProps> = ({ opacity = 0.085 }) => {
  const frame = useCurrentFrame();
  // Step every 2 frames for authentic 15-24fps analog film grain cadence
  const grainTick = Math.floor(frame / 2);
  const seed = (grainTick % 97) + 1;
  const offsetX = Math.round((seededRandom(grainTick * 1.3) - 0.5) * 40);
  const offsetY = Math.round((seededRandom(grainTick * 2.7) - 0.5) * 40);

  return (
    <AbsoluteFill
      style={{
        opacity,
        mixBlendMode: 'overlay',
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      <svg
        width="112%"
        height="112%"
        style={{
          position: 'absolute',
          left: -40 + offsetX,
          top: -40 + offsetY,
        }}
      >
        <filter id={`cinelyric-grain-${seed}`}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.78"
            numOctaves={2}
            seed={seed}
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#cinelyric-grain-${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};
