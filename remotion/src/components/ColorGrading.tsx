import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { GradingSettings } from '../types/timeline';

interface ColorGradingProps {
  grading: GradingSettings;
  beatPulse: number;
  children: React.ReactNode;
}

/**
 * Unified Dark Cold Cinematic Color Grading Wrapper.
 * Desaturates warm tones, shifts shadows/midtones to cold teal & slate blue,
 * dims background to ~58%-68% so ice-white lyrics stay razor sharp, and adds natural 4-corner vignette.
 */
export const ColorGrading: React.FC<ColorGradingProps> = ({ grading, beatPulse, children }) => {
  const brightness = Math.min(0.75, Math.max(0.48, grading.brightness + beatPulse * 0.04));
  const contrast = grading.contrast ?? 1.18;
  const saturate = grading.saturate ?? 0.58;
  const vignetteStrength = grading.vignette_strength ?? 0.72;

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      {/* Graded footage / procedural layer */}
      <AbsoluteFill
        style={{
          filter: `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(2)}) saturate(${saturate.toFixed(2)}) hue-rotate(-7deg)`,
        }}
      >
        {children}
      </AbsoluteFill>

      {/* Cold Teal / Slate Blue tonal wash for cross-clip consistency */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(8, 28, 48, 0.34) 0%, rgba(12, 42, 62, 0.22) 48%, rgba(4, 14, 26, 0.48) 100%)',
          mixBlendMode: 'color',
          pointerEvents: 'none',
        }}
      />

      {/* Deep shadow cool multiplier */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(135deg, rgba(9, 24, 42, 0.28) 0%, rgba(16, 48, 66, 0.14) 50%, rgba(3, 10, 20, 0.36) 100%)',
          mixBlendMode: 'multiply',
          pointerEvents: 'none',
        }}
      />

      {/* Natural 4-corner Cinematic Vignette */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 72% 64% at 50% 48%, rgba(0, 0, 0, 0) 36%, rgba(2, 6, 14, ${(vignetteStrength * 0.65).toFixed(2)}) 76%, rgba(1, 3, 8, ${Math.min(0.94, vignetteStrength * 1.18).toFixed(2)}) 100%)`,
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};
