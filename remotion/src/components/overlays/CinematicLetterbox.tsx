import React from 'react';
import { AbsoluteFill } from 'remotion';

interface CinematicLetterboxProps {
  title?: string;
}

/**
 * Optional Cinematic Letterbox bars with subtle ice-slate hairline border.
 */
export const CinematicLetterbox: React.FC<CinematicLetterboxProps> = ({ title }) => {
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Top matte bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 148,
          background: 'linear-gradient(180deg, #010306 78%, rgba(1, 3, 6, 0.92) 100%)',
          borderBottom: '1px solid rgba(148, 197, 232, 0.14)',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          paddingBottom: 18,
        }}
      >
        {title && (
          <span
            style={{
              fontSize: 18,
              letterSpacing: '0.32em',
              textTransform: 'uppercase',
              color: 'rgba(186, 224, 248, 0.45)',
              fontWeight: 400,
            }}
          >
            {title}
          </span>
        )}
      </div>

      {/* Bottom matte bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 148,
          background: 'linear-gradient(0deg, #010306 78%, rgba(1, 3, 6, 0.92) 100%)',
          borderTop: '1px solid rgba(148, 197, 232, 0.14)',
        }}
      />
    </AbsoluteFill>
  );
};
