import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';

interface ColdLightLeaksProps {
  energy: number;
  beatPulse: number;
}

/**
 * Cold Light Leaks & subtle floating ice-dust motes (pure CSS/SVG, zero heavy video assets).
 */
export const ColdLightLeaks: React.FC<ColdLightLeaksProps> = ({ energy, beatPulse }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;

  const leak1X = 12 + Math.sin(time * 0.42) * 18;
  const leak1Y = 18 + Math.cos(time * 0.31) * 12;
  const leak2X = 86 + Math.cos(time * 0.36 + 1.2) * 16;
  const leak2Y = 74 + Math.sin(time * 0.27 + 0.8) * 14;
  const baseOpacity = 0.22 + energy * 0.16 + beatPulse * 0.14;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Upper-left ice-cyan leak */}
      <div
        style={{
          position: 'absolute',
          left: `${leak1X}%`,
          top: `${leak1Y}%`,
          width: 720,
          height: 720,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(125, 211, 252, 0.32) 0%, rgba(56, 189, 248, 0.10) 42%, transparent 72%)',
          opacity: baseOpacity,
          mixBlendMode: 'screen',
          filter: 'blur(36px)',
        }}
      />

      {/* Lower-right slate-teal leak */}
      <div
        style={{
          position: 'absolute',
          left: `${leak2X}%`,
          top: `${leak2Y}%`,
          width: 680,
          height: 680,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(94, 234, 212, 0.22) 0%, rgba(30, 64, 105, 0.12) 48%, transparent 74%)',
          opacity: baseOpacity * 0.9,
          mixBlendMode: 'screen',
          filter: 'blur(44px)',
        }}
      />

      {/* Crisp floating bokeh dust specs */}
      {Array.from({ length: 14 }).map((_, i) => {
        const seed = i * 31.7 + 4.3;
        const x = ((Math.sin(seed) * 0.5 + 0.5) * 100 + Math.sin(time * 0.5 + seed) * 6 + 100) % 100;
        const y = (((Math.cos(seed * 1.4) * 0.5 + 0.5) * 100 - time * (3.2 + (i % 4) * 1.4)) % 100 + 100) % 100;
        const sz = 3 + (i % 4) * 2.2;
        const alpha = 0.18 + 0.2 * Math.sin(time * 1.8 + seed);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${x}%`,
              top: `${y}%`,
              width: sz,
              height: sz,
              borderRadius: '50%',
              backgroundColor: 'rgba(224, 242, 254, 0.9)',
              boxShadow: '0 0 10px rgba(125, 211, 252, 0.7)',
              opacity: Math.max(0.04, alpha),
              filter: i % 3 === 0 ? 'blur(1.5px)' : 'none',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
