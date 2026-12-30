import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';

interface VhsScanlinesProps {
  isDrop: boolean;
  beatPulse: number;
}

/**
 * Subtle VHS / CRT scanlines + occasional cold tracking band on high-energy beats.
 */
export const VhsScanlines: React.FC<VhsScanlinesProps> = ({ isDrop, beatPulse }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;

  const trackingY = ((time * 185) % 130) - 15;
  const trackingOpacity = isDrop ? 0.08 + beatPulse * 0.1 : 0.035;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Crisp subtle scanlines */}
      <AbsoluteFill
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(186, 230, 253, 0.032) 0px, rgba(186, 230, 253, 0.032) 1px, transparent 1px, transparent 4px)',
          opacity: 0.72,
          mixBlendMode: 'screen',
        }}
      />

      {/* Slow drifting VHS tracking shimmer bar */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: `${trackingY}%`,
          height: isDrop ? 90 : 54,
          background:
            'linear-gradient(180deg, transparent 0%, rgba(148, 210, 240, 0.45) 50%, transparent 100%)',
          opacity: trackingOpacity,
          mixBlendMode: 'screen',
          filter: 'blur(6px)',
        }}
      />
    </AbsoluteFill>
  );
};
