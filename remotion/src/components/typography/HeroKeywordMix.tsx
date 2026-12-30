import React from 'react';
import { Easing, interpolate } from 'remotion';
import { FONTS } from '../../styles/fonts';
import type { LyricPhrase } from '../../types/timeline';

interface Props {
  phrase: LyricPhrase;
  timeSec: number;
}

/**
 * Style 2: Hero Keyword Mix
 * Highlights 1–2 salient/closing keywords in larger italic Serif or Script font
 * with an icy blue/white cinematic glow.
 */
export const HeroKeywordMix: React.FC<Props> = ({ phrase, timeSec }) => {
  const heroSet = new Set(phrase.hero_indices && phrase.hero_indices.length > 0 ? phrase.hero_indices : [phrase.words.length - 1]);
  const useScript = phrase.id % 2 === 1;

  const exitOpacity = interpolate(timeSec, [phrase.end - 0.12, phrase.end + 0.32], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        width: '100%',
        padding: '0 82px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'baseline',
        gap: '10px 20px',
        opacity: exitOpacity,
      }}
    >
      {phrase.words.map((w, idx) => {
        const isHero = heroSet.has(idx);
        const p = interpolate(timeSec, [w.start - 0.08, w.start + 0.34], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.poly(4)),
        });

        const translateY = interpolate(p, [0, 1], [isHero ? 30 : 16, 0]);
        const scale = isHero ? interpolate(p, [0, 1], [0.88, 1.02]) : 1;

        return (
          <span
            key={`${phrase.id}-${idx}`}
            style={{
              fontFamily: isHero ? (useScript ? FONTS.script : FONTS.serifItalic) : FONTS.sans,
              fontStyle: isHero && !useScript ? 'italic' : 'normal',
              fontWeight: isHero ? 700 : 300,
              fontSize: isHero ? (useScript ? 84 : 78) : 48,
              lineHeight: 1.42,
              letterSpacing: isHero ? '0.02em' : '0.05em',
              color: isHero ? '#e0f4ff' : 'rgba(226, 238, 248, 0.84)',
              opacity: p,
              transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
              textShadow: isHero
                ? '0 0 26px rgba(125, 211, 252, 0.85), 0 0 58px rgba(56, 189, 248, 0.45), 0 4px 16px rgba(0, 0, 0, 0.9)'
                : '0 2px 14px rgba(0, 0, 0, 0.8)',
              padding: isHero ? '0 4px' : '0',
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
