import React from 'react';
import { Easing, interpolate } from 'remotion';
import { FONTS } from '../../styles/fonts';
import type { LyricPhrase } from '../../types/timeline';

interface Props {
  phrase: LyricPhrase;
  timeSec: number;
}

/**
 * Style 1: Cinematic Fade & Blur
 * Each word emerges from soft blur (14px -> 0) with gentle upward float
 * and slowly expanding letter-spacing.
 */
export const CinematicFadeBlur: React.FC<Props> = ({ phrase, timeSec }) => {
  const phraseDuration = Math.max(0.5, phrase.end - phrase.start);
  const phraseProgress = Math.max(0, Math.min(1, (timeSec - phrase.start) / phraseDuration));

  const exitOpacity = interpolate(timeSec, [phrase.end - 0.15, phrase.end + 0.35], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitBlur = interpolate(timeSec, [phrase.end - 0.1, phrase.end + 0.35], [0, 10], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const letterSpacing = interpolate(phraseProgress, [0, 1], [0.02, 0.095]);

  return (
    <div
      style={{
        width: '100%',
        padding: '0 88px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'baseline',
        gap: '12px 20px',
        opacity: exitOpacity,
        filter: exitBlur > 0.2 ? `blur(${exitBlur.toFixed(1)}px)` : 'none',
      }}
    >
      {phrase.words.map((w, idx) => {
        const revealDur = Math.max(0.28, Math.min(0.55, (w.end - w.start) * 1.1));
        const p = interpolate(timeSec, [w.start - 0.06, w.start + revealDur], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        });

        const blur = interpolate(p, [0, 1], [14, 0]);
        const translateY = interpolate(p, [0, 1], [24, 0]);

        return (
          <span
            key={`${phrase.id}-${idx}`}
            style={{
              fontFamily: FONTS.sans,
              fontWeight: 300,
              fontSize: 54,
              lineHeight: 1.44,
              letterSpacing: `${letterSpacing.toFixed(3)}em`,
              color: '#eaf4fc',
              opacity: p,
              transform: `translate3d(0, ${translateY.toFixed(1)}px, 0)`,
              filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : 'none',
              textShadow: '0 4px 28px rgba(125, 211, 252, 0.28), 0 2px 10px rgba(0, 0, 0, 0.85)',
              display: 'inline-block',
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );
};
