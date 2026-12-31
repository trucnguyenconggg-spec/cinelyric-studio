import React from 'react';
import { Easing, interpolate } from 'remotion';
import { FONTS } from '../../styles/fonts';
import type { LyricPhrase } from '../../types/timeline';

interface Props {
  phrase: LyricPhrase;
  timeSec: number;
}

/**
 * Style 3: Word-by-Word Karaoke Glow
 * Full sentence stays visible at ~30% opacity; each word illuminates brightly
 * and crisply at its exact word-level timestamp.
 */
export const KaraokeGlow: React.FC<Props> = ({ phrase, timeSec }) => {
  const enterOpacity = interpolate(timeSec, [phrase.start - 0.25, phrase.start + 0.12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOpacity = interpolate(timeSec, [phrase.end - 0.1, phrase.end + 0.3], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        width: '100%',
        padding: '0 84px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '14px 20px',
        opacity: enterOpacity * exitOpacity,
      }}
    >
      {phrase.words.map((w, idx) => {
        const isCurrent = timeSec >= w.start && timeSec <= w.end + 0.08;
        const hasSung = timeSec >= w.start;

        const glowP = interpolate(timeSec, [w.start - 0.04, w.start + 0.09], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.quad),
        });

        const safeEnd = Math.max(w.end, w.start + 0.12);
        const mid = w.start + (safeEnd - w.start) * 0.5;
        const activePulse = isCurrent
          ? interpolate(timeSec, [w.start, mid, safeEnd + 0.08], [1.06, 1.09, 1.02], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          : 1.0;

        const wordOpacity = hasSung ? interpolate(glowP, [0, 1], [0.3, 1.0]) : 0.28;
        const blurPx = hasSung ? interpolate(glowP, [0, 1], [2.2, 0]) : 1.6;

        return (
          <span
            key={`${phrase.id}-${idx}`}
            style={{
              fontFamily: FONTS.sans,
              fontWeight: hasSung ? 600 : 400,
              fontSize: 58,
              lineHeight: 1.44,
              letterSpacing: '0.02em',
              color: isCurrent ? '#ffffff' : hasSung ? '#dff2ff' : 'rgba(203, 224, 240, 0.9)',
              opacity: wordOpacity,
              transform: `scale(${activePulse.toFixed(3)})`,
              filter: blurPx > 0.15 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
              textShadow: isCurrent
                ? '0 0 22px rgba(125, 211, 252, 0.95), 0 0 48px rgba(56, 189, 248, 0.55), 0 3px 14px rgba(0,0,0,0.9)'
                : hasSung
                  ? '0 0 14px rgba(125, 211, 252, 0.42), 0 2px 10px rgba(0,0,0,0.85)'
                  : 'none',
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
