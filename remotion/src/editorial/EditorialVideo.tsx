import React from 'react';
import { AbsoluteFill, Audio, Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { EditorialLyrics } from './EditorialLyrics';
import { InkWashBackground } from './InkWashBackground';
import { LOCAL_FONTS, useLocalEditorialFonts } from './localFonts';
import { EDITORIAL_FRAME, type EditorialCue, type EditorialVideoProps } from './types';

function sampleEnvelope(curve: number[] | undefined, timeSec: number, hz = 30): number {
  if (!curve || curve.length === 0) return 0.35;
  const idx = timeSec * hz;
  const i0 = Math.max(0, Math.min(curve.length - 1, Math.floor(idx)));
  const i1 = Math.min(curve.length - 1, i0 + 1);
  const f = idx - Math.floor(idx);
  return curve[i0] * (1 - f) + curve[i1] * f;
}

/**
 * Compute smooth Ink-Wash cross-fade factor [0..1] between midnight_ink (0) and mist_light (1).
 * Transitions gracefully over 1.35s at major poetic shifts (ZERO sudden flash).
 */
function computeMistFactor(cues: EditorialCue[], timeSec: number): number {
  const mistCues = cues.filter((c) => c.theme === 'mist_light');
  if (mistCues.length === 0) return 0;

  const mistStart = mistCues[0].start;
  const mistEnd = mistCues[mistCues.length - 1].end;
  const fadeDur = 1.35;

  const fadeIn = interpolate(timeSec, [mistStart - 0.55, mistStart - 0.55 + fadeDur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const fadeOut = interpolate(timeSec, [mistEnd - 0.3, mistEnd - 0.3 + fadeDur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  return Math.max(0, Math.min(1, fadeIn * (1 - fadeOut)));
}

function lerpRgb(c1: [number, number, number], c2: [number, number, number], t: number): string {
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Debug Overlay showing fixed 9:16 TikTok/Reels/Shorts Safe-Zone boundaries.
 */
const SafeZoneDebugOverlay: React.FC = () => {
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Shaded danger zones */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: EDITORIAL_FRAME.SAFE_TOP,
          backgroundColor: 'rgba(239, 68, 68, 0.14)',
          borderBottom: '2px dashed rgba(248, 113, 113, 0.85)',
          display: 'flex',
          alignItems: 'flex-end',
          padding: '8px 18px',
          color: '#fca5a5',
          fontSize: 20,
          fontFamily: LOCAL_FONTS.sansMedium,
        }}
      >
        TOP UNSAFE ZONE (18% = 346px) — Title sits delicately at 12.8%
      </div>

      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: EDITORIAL_FRAME.SAFE_BOTTOM,
          backgroundColor: 'rgba(239, 68, 68, 0.14)',
          borderTop: '2px dashed rgba(248, 113, 113, 0.85)',
          padding: '10px 18px',
          color: '#fca5a5',
          fontSize: 20,
          fontFamily: LOCAL_FONTS.sansMedium,
        }}
      >
        BOTTOM UNSAFE ZONE (28% = 538px) — TikTok/Reels Caption & Audio Bar
      </div>

      <div
        style={{
          position: 'absolute',
          top: EDITORIAL_FRAME.SAFE_TOP,
          bottom: EDITORIAL_FRAME.SAFE_BOTTOM,
          left: 0,
          width: EDITORIAL_FRAME.SAFE_LEFT,
          backgroundColor: 'rgba(239, 68, 68, 0.12)',
          borderRight: '2px dashed rgba(248, 113, 113, 0.85)',
        }}
      />

      <div
        style={{
          position: 'absolute',
          top: EDITORIAL_FRAME.SAFE_TOP,
          bottom: EDITORIAL_FRAME.SAFE_BOTTOM,
          right: 0,
          width: EDITORIAL_FRAME.SAFE_RIGHT,
          backgroundColor: 'rgba(239, 68, 68, 0.12)',
          borderLeft: '2px dashed rgba(248, 113, 113, 0.85)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span
          style={{
            transform: 'rotate(-90deg)',
            whiteSpace: 'nowrap',
            color: '#fca5a5',
            fontSize: 18,
            fontFamily: LOCAL_FONTS.sansMedium,
          }}
        >
          RIGHT ICONS (16% = 173px)
        </span>
      </div>

      {/* Crisp Green Safe-Zone Frame */}
      <div
        style={{
          position: 'absolute',
          top: EDITORIAL_FRAME.SAFE_TOP,
          bottom: EDITORIAL_FRAME.SAFE_BOTTOM,
          left: EDITORIAL_FRAME.SAFE_LEFT,
          right: EDITORIAL_FRAME.SAFE_RIGHT,
          border: '3px solid rgba(52, 211, 153, 0.92)',
          boxShadow: 'inset 0 0 24px rgba(52, 211, 153, 0.16)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 14,
            backgroundColor: 'rgba(6, 78, 59, 0.82)',
            color: '#6ee7b7',
            padding: '4px 12px',
            borderRadius: 6,
            fontSize: 18,
            fontFamily: LOCAL_FONTS.sansMedium,
          }}
        >
          SAFE-ZONE LYRICS CONTAINER (799 × 1036px) • 1080×1920 9:16
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const EditorialVideo: React.FC<EditorialVideoProps> = ({ config }) => {
  useLocalEditorialFonts();

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeSec = frame / fps;

  const mistFactor = computeMistFactor(config.cues, timeSec);
  const hz = config.audioReactive?.sample_rate_hz || 30;
  const bassLevel = sampleEnvelope(config.audioReactive?.bass, timeSec, hz);
  const vocalLevel = sampleEnvelope(config.audioReactive?.vocal, timeSec, hz);

  const titleColor = lerpRgb([232, 238, 245], [13, 27, 42], mistFactor);
  const artistColor = lerpRgb([212, 175, 55], [142, 104, 22], mistFactor);

  // Auto-scale title font if song title is long
  const titleLen = (config.song_title || '').length;
  const titleFontSize = titleLen > 28 ? 20 : titleLen > 20 ? 23 : 26;

  // Gentle opening fade-in and closing fade-out
  const masterOpacity =
    interpolate(timeSec, [0, 0.65], [0, 1], { extrapolateRight: 'clamp' }) *
    interpolate(timeSec, [Math.max(0, config.duration - 1.2), config.duration], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

  return (
    <AbsoluteFill style={{ backgroundColor: '#070E1A', overflow: 'hidden' }}>
      {/* Mastered Audio Track (trimmed <= 24.5s + 1.5s fade-out) */}
      {config.audioFile ? <Audio src={staticFile(config.audioFile)} /> : null}

      {/* Code-generated Ink-Wash Canvas Background + Parallax Fireflies + 5% Film Grain */}
      <InkWashBackground mistFactor={mistFactor} bassLevel={bassLevel} vocalLevel={vocalLevel} />

      <AbsoluteFill style={{ opacity: masterOpacity }}>
        {/* Refined Top Editorial Header: SONG_TITLE & ARTIST_NAME at 12.8% from top */}
        <div
          style={{
            position: 'absolute',
            top: EDITORIAL_FRAME.TITLE_TOP,
            left: EDITORIAL_FRAME.SAFE_LEFT,
            right: EDITORIAL_FRAME.SAFE_RIGHT,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              fontFamily: LOCAL_FONTS.sansLight,
              fontWeight: 300,
              fontSize: titleFontSize,
              letterSpacing: '0.26em',
              color: titleColor,
              opacity: 0.86,
              textAlign: 'center',
              textTransform: 'uppercase',
            }}
          >
            {config.song_title}
          </div>
          <div
            style={{
              fontFamily: LOCAL_FONTS.sansLight,
              fontWeight: 300,
              fontSize: 16,
              letterSpacing: '0.32em',
              color: artistColor,
              opacity: 0.82,
              textAlign: 'center',
              textTransform: 'uppercase',
            }}
          >
            {config.artist_name}
          </div>
        </div>

        {/* Strict Safe-Zone Editorial Kinetic Typography */}
        <EditorialLyrics
          cues={config.cues}
          timeSec={timeSec}
          mistFactor={mistFactor}
          vocalLevel={vocalLevel}
        />
      </AbsoluteFill>

      {/* Optional Safe-Zone Debug Overlay */}
      {config.debugSafeZone ? <SafeZoneDebugOverlay /> : null}
    </AbsoluteFill>
  );
};
