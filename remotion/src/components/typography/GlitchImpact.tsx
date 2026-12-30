import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { seededRandom } from '../../engine/styleEngine';
import { FONTS } from '../../styles/fonts';
import type { LyricPhrase } from '../../types/timeline';

interface Props {
  phrase: LyricPhrase;
  timeSec: number;
  beatPulse: number;
}

/**
 * Style 4: Glitch / Impact Cut (For heavy beats & drops)
 * Words snap in crisply on rhythm with 2–3 frame RGB chromatic aberration split
 * and subtle micro-shake impact.
 */
export const GlitchImpact: React.FC<Props> = ({ phrase, timeSec, beatPulse }) => {
  const frame = useCurrentFrame();

  const exitOpacity = interpolate(timeSec, [phrase.end - 0.08, phrase.end + 0.18], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Trigger chromatic split on newly landed words (within 0.11s ~ 3 frames) or heavy beat pulse
  const activeWordJustHit = phrase.words.some((w) => timeSec >= w.start && timeSec - w.start < 0.11);
  const glitchIntensity = activeWordJustHit ? 1.0 : beatPulse > 0.65 ? beatPulse * 0.7 : 0;

  const shakeX = glitchIntensity > 0.1 ? (seededRandom(frame * 3.1) - 0.5) * 14 * glitchIntensity : 0;
  const shakeY = glitchIntensity > 0.1 ? (seededRandom(frame * 7.7) - 0.5) * 8 * glitchIntensity : 0;
  const rgbShift = glitchIntensity * 6.5;

  const renderWords = (color: string, extraStyle?: React.CSSProperties) => (
    <div
      style={{
        width: '100%',
        padding: '0 76px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '10px 18px',
        ...extraStyle,
      }}
    >
      {phrase.words.map((w, idx) => {
        const visible = timeSec >= w.start - 0.02;
        if (!visible) return null;
        const dt = Math.max(0, timeSec - w.start);
        const slamScale = interpolate(dt, [0, 0.07], [1.22, 1.0], {
          extrapolateRight: 'clamp',
        });

        return (
          <span
            key={`${phrase.id}-${idx}`}
            style={{
              fontFamily: FONTS.geometric,
              fontWeight: 800,
              fontSize: 62,
              lineHeight: 1.36,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color,
              transform: `scale(${slamScale.toFixed(3)})`,
              display: 'inline-block',
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        opacity: exitOpacity,
        transform: `translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0)`,
      }}
    >
      {/* Cyan RGB channel offset */}
      {rgbShift > 0.5 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate3d(${(-rgbShift).toFixed(1)}px, 0, 0)`,
            opacity: 0.72,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        >
          {renderWords('#38bdf8')}
        </div>
      )}

      {/* Crimson RGB channel offset */}
      {rgbShift > 0.5 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate3d(${rgbShift.toFixed(1)}px, 0, 0)`,
            opacity: 0.65,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        >
          {renderWords('#f43f5e')}
        </div>
      )}

      {/* Primary crisp ice-white impact layer */}
      {renderWords('#f4faff', {
        textShadow: '0 0 28px rgba(125, 211, 252, 0.45), 0 6px 24px rgba(0, 0, 0, 0.92)',
      })}
    </div>
  );
};
