import React from 'react';
import { AbsoluteFill, Easing, interpolate } from 'remotion';
import { LOCAL_FONTS } from './localFonts';
import { EDITORIAL_FRAME, type EditorialCue } from './types';

interface EditorialLyricsProps {
  cues: EditorialCue[];
  timeSec: number;
  mistFactor: number; // 0 = Midnight Ink, 1 = Mist Light
  vocalLevel: number;
}

const SMOOTH_EASE = Easing.bezier(0.22, 1, 0.36, 1);

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHexRgb(c1: [number, number, number], c2: [number, number, number], t: number): string {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;
}

/**
 * Editorial Cổ Phong Hiện Đại Kinetic Typography Layer.
 * - Strictly confined inside 9:16 Social Safe-Zone (Top 18%, Bottom 28%, Left 10%, Right 16%)
 * - Balanced 2-line wrap (3–5 words/line, zero orphan 1-word breaks)
 * - Hero words enlarged +18%, italic Playfair Display, subtle gold/moonlight soft bloom
 * - Smooth enter: translateY(24px -> 0) + blur(8px -> 0) + opacity(0 -> 1) with cubic-bezier(0.22, 1, 0.36, 1)
 * - Smooth exit: previous line fades out and drifts gently upward (-26px) creating depth
 */
export const EditorialLyrics: React.FC<EditorialLyricsProps> = ({
  cues,
  timeSec,
  mistFactor,
  vocalLevel,
}) => {
  // Show any cue within its active window + graceful exit tail so outgoing & incoming lines overlap softly
  const visibleCues = cues.filter((c) => timeSec >= c.start - 0.12 && timeSec <= c.end + 0.85);

  const bodyColor = lerpHexRgb([232, 238, 245], [13, 27, 42], mistFactor); // #E8EEF5 <-> #0D1B2A
  const heroColor = lerpHexRgb([244, 232, 193], [142, 104, 22], mistFactor); // Luminous moonlight gold <-> deep antique gold
  const goldAccent = lerpHexRgb([212, 175, 55], [158, 118, 28], mistFactor);

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Fixed Social Safe-Zone Lyrics Container */}
      <div
        style={{
          position: 'absolute',
          top: EDITORIAL_FRAME.SAFE_TOP,
          bottom: EDITORIAL_FRAME.SAFE_BOTTOM,
          left: EDITORIAL_FRAME.SAFE_LEFT,
          right: EDITORIAL_FRAME.SAFE_RIGHT,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {visibleCues.map((cue) => {
          const heroSet = new Set(cue.hero_indices);
          const enterDur = 0.72;
          const enterP = interpolate(timeSec, [cue.start - 0.08, cue.start - 0.08 + enterDur], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: SMOOTH_EASE,
          });

          const exitDur = 0.72;
          const exitP = interpolate(timeSec, [cue.end - 0.08, cue.end - 0.08 + exitDur], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: SMOOTH_EASE,
          });

          // Continuous slow upward camera drift during reading + deeper float-up on exit
          const lifeP = interpolate(timeSec, [cue.start, cue.end], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

          const enterY = interpolate(enterP, [0, 1], [24, 0]);
          const driftY = interpolate(lifeP, [0, 1], [4, -6]);
          const exitY = interpolate(exitP, [0, 1], [0, -28]);
          const totalY = enterY + driftY + exitY;

          const enterBlur = interpolate(enterP, [0, 1], [8, 0]);
          const exitBlur = interpolate(exitP, [0, 1], [0, 6]);
          const totalBlur = enterBlur + exitBlur;

          const opacity = enterP * (1 - exitP);
          if (opacity <= 0.01) return null;

          // Map balanced lines back to global word indices so hero words match accurately
          let globalWordCursor = 0;
          const structuredLines = cue.lines.map((lineText) => {
            const tokens = lineText.split(/\s+/).filter(Boolean);
            return tokens.map((token) => {
              const idx = globalWordCursor++;
              return { token, idx, isHero: heroSet.has(idx) };
            });
          });

          const glowBoost = 16 + vocalLevel * 18;

          return (
            <div
              key={cue.id}
              style={{
                position: 'absolute',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 14,
                opacity,
                transform: `translate3d(0, ${totalY.toFixed(2)}px, 0)`,
                filter: totalBlur > 0.15 ? `blur(${totalBlur.toFixed(2)}px)` : 'none',
              }}
            >
              {/* Delicate gold/moonlight hairline flourish above each stanza */}
              <div
                style={{
                  width: `${Math.round(56 * enterP)}px`,
                  height: 1.5,
                  background: `linear-gradient(90deg, transparent, ${goldAccent}, transparent)`,
                  opacity: 0.65,
                  marginBottom: 8,
                }}
              />

              {structuredLines.map((lineTokens, lineIdx) => (
                <div
                  key={`${cue.id}-l-${lineIdx}`}
                  style={{
                    display: 'flex',
                    flexWrap: 'nowrap',
                    justifyContent: 'center',
                    alignItems: 'baseline',
                    gap: 16,
                    maxWidth: '100%',
                  }}
                >
                  {lineTokens.map(({ token, idx, isHero }) => (
                    <span
                      key={`${cue.id}-w-${idx}`}
                      style={{
                        fontFamily: isHero ? LOCAL_FONTS.heroItalic : LOCAL_FONTS.serif,
                        fontStyle: isHero ? 'italic' : 'normal',
                        fontWeight: isHero ? 600 : 500,
                        fontSize: isHero ? 74 : 62, // +19% scale on Hero words, 62px readable on mobile
                        lineHeight: 1.42,
                        letterSpacing: isHero ? '0.015em' : '0.02em',
                        color: isHero ? heroColor : bodyColor,
                        textShadow:
                          mistFactor <= 0.5
                            ? isHero
                              ? `0 0 ${glowBoost.toFixed(0)}px rgba(212, 175, 55, 0.55), 0 0 38px rgba(232, 238, 245, 0.35), 0 4px 18px rgba(0, 0, 0, 0.65)`
                              : '0 2px 16px rgba(4, 10, 20, 0.72)'
                            : isHero
                              ? `0 0 ${Math.round(glowBoost * 0.6)}px rgba(158, 118, 28, 0.28), 0 2px 8px rgba(255, 255, 255, 0.6)`
                              : '0 1px 10px rgba(255, 255, 255, 0.45)',
                        whiteSpace: 'nowrap',
                        display: 'inline-block',
                      }}
                    >
                      {token}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
