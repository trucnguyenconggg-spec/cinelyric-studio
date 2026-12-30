import React from 'react';
import { Easing, interpolate } from 'remotion';
import { FONTS } from '../../styles/fonts';
import type { LyricPhrase, WordTimestamp } from '../../types/timeline';

interface Props {
  phrase: LyricPhrase;
  timeSec: number;
}

/**
 * Style 5: Stacked Minimalist
 * Breaks the phrase into 2–3 staggered editorial lines (left / right / center)
 * instead of always dead-center, pairing clean sans with refined editorial serif italic.
 */
export const StackedMinimalist: React.FC<Props> = ({ phrase, timeSec }) => {
  const words = phrase.words;
  const lineCount = words.length >= 6 ? 3 : words.length >= 3 ? 2 : 1;
  const chunkSize = Math.ceil(words.length / lineCount);

  const lines: WordTimestamp[][] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    lines.push(words.slice(i, i + chunkSize));
  }

  const exitOpacity = interpolate(timeSec, [phrase.end - 0.14, phrase.end + 0.3], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Staggered alignment patterns based on phrase.alignment
  const patterns: Array<Array<'flex-start' | 'center' | 'flex-end'>> = [
    ['flex-start', 'flex-end', 'center'],
    ['flex-end', 'flex-start', 'flex-end'],
    ['center', 'flex-start', 'flex-end'],
  ];
  const patternIdx = phrase.alignment === 'left' ? 0 : phrase.alignment === 'right' ? 1 : 2;
  const alignPattern = patterns[patternIdx];

  const ruleProgress = interpolate(timeSec, [phrase.start, phrase.start + 0.45], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  return (
    <div
      style={{
        width: '100%',
        padding: '0 104px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        opacity: exitOpacity,
      }}
    >
      {/* Subtle minimalist slate hairline */}
      <div
        style={{
          width: `${Math.round(ruleProgress * 120)}px`,
          height: 2,
          background: 'linear-gradient(90deg, rgba(125, 211, 252, 0.75), rgba(125, 211, 252, 0))',
          alignSelf: alignPattern[0],
          marginBottom: 4,
        }}
      />

      {lines.map((lineWords, lineIdx) => {
        const lineStart = lineWords[0]?.start ?? phrase.start;
        const p = interpolate(timeSec, [lineStart - 0.08, lineStart + 0.36], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        });

        const justify = alignPattern[lineIdx % alignPattern.length];
        const slideDir = justify === 'flex-start' ? -28 : justify === 'flex-end' ? 28 : 0;
        const translateX = interpolate(p, [0, 1], [slideDir, 0]);
        const isAccentLine = lineIdx === lines.length - 1 && lines.length > 1;

        return (
          <div
            key={`${phrase.id}-line-${lineIdx}`}
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: justify,
              flexWrap: 'wrap',
              gap: '8px 16px',
              opacity: p,
              transform: `translate3d(${translateX.toFixed(1)}px, 0, 0)`,
            }}
          >
            {lineWords.map((w, wIdx) => (
              <span
                key={`${phrase.id}-${lineIdx}-${wIdx}`}
                style={{
                  fontFamily: isAccentLine ? FONTS.editorialSerif : FONTS.geometric,
                  fontStyle: isAccentLine ? 'italic' : 'normal',
                  fontWeight: isAccentLine ? 600 : 300,
                  fontSize: isAccentLine ? 68 : 48,
                  lineHeight: 1.38,
                  letterSpacing: isAccentLine ? '0.03em' : '0.12em',
                  textTransform: isAccentLine ? 'none' : 'uppercase',
                  color: isAccentLine ? '#d9f2ff' : 'rgba(232, 242, 252, 0.9)',
                  textShadow: isAccentLine
                    ? '0 0 24px rgba(125, 211, 252, 0.55), 0 4px 16px rgba(0, 0, 0, 0.9)'
                    : '0 2px 14px rgba(0, 0, 0, 0.85)',
                }}
              >
                {w.word}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
};
