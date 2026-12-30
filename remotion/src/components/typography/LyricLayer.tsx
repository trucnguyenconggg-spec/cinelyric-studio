import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { resolvePhraseStyle } from '../../engine/styleEngine';
import type { TimelineData } from '../../types/timeline';
import { CinematicFadeBlur } from './CinematicFadeBlur';
import { GlitchImpact } from './GlitchImpact';
import { HeroKeywordMix } from './HeroKeywordMix';
import { KaraokeGlow } from './KaraokeGlow';
import { StackedMinimalist } from './StackedMinimalist';

interface LyricLayerProps {
  timeline: TimelineData;
  beatPulse: number;
}

/**
 * Orchestrates active lyric phrases and routes each phrase to its assigned
 * Kinetic Typography style component.
 */
export const LyricLayer: React.FC<LyricLayerProps> = ({ timeline, beatPulse }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeSec = frame / fps;

  // Keep a small pre-roll and tail window for smooth entrance/exit fades
  const activePhrase = timeline.phrases.find(
    (p) => timeSec >= p.start - 0.25 && timeSec <= p.end + 0.36
  );

  if (!activePhrase) {
    return null;
  }

  const style = resolvePhraseStyle(activePhrase, timeline.visual.effect_density);

  // Subtle vertical positioning variety so captions breathe naturally in 9:16 frame
  const verticalOffsets = ['47%', '51%', '44%', '53%'];
  const topPosition =
    style === 'stacked_minimalist' ? '48%' : verticalOffsets[activePhrase.id % verticalOffsets.length];

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: topPosition,
          transform: 'translateY(-50%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {style === 'cinematic_fade_blur' && (
          <CinematicFadeBlur phrase={activePhrase} timeSec={timeSec} />
        )}
        {style === 'hero_keyword_mix' && (
          <HeroKeywordMix phrase={activePhrase} timeSec={timeSec} />
        )}
        {style === 'karaoke_glow' && <KaraokeGlow phrase={activePhrase} timeSec={timeSec} />}
        {style === 'glitch_impact' && (
          <GlitchImpact phrase={activePhrase} timeSec={timeSec} beatPulse={beatPulse} />
        )}
        {style === 'stacked_minimalist' && (
          <StackedMinimalist phrase={activePhrase} timeSec={timeSec} />
        )}
      </div>
    </AbsoluteFill>
  );
};
