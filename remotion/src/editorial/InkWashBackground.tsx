import React, { useEffect, useRef } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { EDITORIAL_FRAME } from './types';

interface InkWashBackgroundProps {
  mistFactor: number; // 0 = Midnight Ink (#070E1A -> #11223A), 1 = Mist Light (#DCE4EC)
  bassLevel: number; // [0..1] audio-reactive sub-bass
  vocalLevel: number; // [0..1] audio-reactive vocal amplitude
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(c1: [number, number, number], c2: [number, number, number], t: number): string {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Code-generated Vertical 9:16 Editorial Canvas Background (Cổ Phong Hiện Đại):
 * - Dynamic vertical Midnight Ink gradient (#070E1A -> #11223A -> #070E1A)
 * - Silky Ink-Wash cross-fade to Misty Parchment (#DCE4EC) at major transitions
 * - Drifting watercolor mist/ink plumes
 * - Audio-reactive moonlight halo behind Safe-Zone lyrics
 * - 3-depth parallax fireflies / bokeh light dust (gold #D4AF37 & silver #E8EEF5)
 * - Ultra-fine 35mm film grain (opacity 5%) & gentle 4-corner vignette
 */
export const InkWashBackground: React.FC<InkWashBackgroundProps> = ({
  mistFactor,
  bassLevel,
  vocalLevel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const safeCenterX = (EDITORIAL_FRAME.SAFE_LEFT + (EDITORIAL_FRAME.WIDTH - EDITORIAL_FRAME.SAFE_RIGHT)) * 0.5;
  const safeCenterY = (EDITORIAL_FRAME.SAFE_TOP + (EDITORIAL_FRAME.HEIGHT - EDITORIAL_FRAME.SAFE_BOTTOM)) * 0.5;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const sx = w / EDITORIAL_FRAME.WIDTH;
    const sy = h / EDITORIAL_FRAME.HEIGHT;

    // 1. Dynamic vertical gradient smoothly interpolating Midnight Ink <-> Misty Light
    const topColor = lerpRgb([7, 14, 26], [206, 217, 228], mistFactor);
    const midColor = lerpRgb([17, 34, 58], [220, 228, 236], mistFactor);
    const botColor = lerpRgb([7, 14, 26], [198, 210, 222], mistFactor);

    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, topColor);
    bgGrad.addColorStop(0.48 + Math.sin(time * 0.22) * 0.04, midColor);
    bgGrad.addColorStop(1, botColor);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Slow drifting ink-wash / watercolor mist plumes
    const plumes = [
      { fx: 0.22, fy: 0.24, r: 0.62, speed: 0.19, phase: 0.4, warm: false },
      { fx: 0.80, fy: 0.38, r: 0.56, speed: 0.15, phase: 1.9, warm: true },
      { fx: 0.45, fy: 0.66, r: 0.68, speed: 0.17, phase: 3.3, warm: false },
      { fx: 0.18, fy: 0.82, r: 0.52, speed: 0.14, phase: 4.7, warm: false },
      { fx: 0.72, fy: 0.16, r: 0.48, speed: 0.21, phase: 5.5, warm: true },
    ];

    ctx.save();
    ctx.globalCompositeOperation = mistFactor > 0.5 ? 'multiply' : 'screen';
    for (const p of plumes) {
      const cx = w * (p.fx + 0.13 * Math.sin(time * p.speed + p.phase));
      const cy = h * (p.fy + 0.09 * Math.cos(time * p.speed * 0.8 + p.phase));
      const radius = Math.max(w, h) * p.r;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);

      if (mistFactor <= 0.5) {
        const darkAlpha = (p.warm ? 0.08 : 0.15) * (1 - mistFactor * 1.4) * (0.9 + bassLevel * 0.25);
        const col = p.warm ? '212, 175, 55' : '64, 128, 184';
        g.addColorStop(0, `rgba(${col}, ${Math.max(0, darkAlpha).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${col}, ${Math.max(0, darkAlpha * 0.35).toFixed(3)})`);
        g.addColorStop(1, 'rgba(7, 14, 26, 0)');
      } else {
        const inkAlpha = (p.warm ? 0.06 : 0.11) * ((mistFactor - 0.5) * 2);
        const col = p.warm ? '156, 132, 82' : '112, 134, 158';
        g.addColorStop(0, `rgba(${col}, ${Math.max(0, inkAlpha).toFixed(3)})`);
        g.addColorStop(0.6, `rgba(${col}, ${Math.max(0, inkAlpha * 0.32).toFixed(3)})`);
        g.addColorStop(1, 'rgba(220, 228, 236, 0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    // 3. Subtle Audio-Reactive Moonlight / Editorial Halo behind Lyrics Safe-Zone
    const haloX = safeCenterX * sx;
    const haloY = safeCenterY * sy;
    const pulse = bassLevel * 0.55 + vocalLevel * 0.45;
    const haloRadius = w * (0.46 + pulse * 0.12);

    ctx.save();
    ctx.globalCompositeOperation = mistFactor > 0.55 ? 'soft-light' : 'screen';
    const halo = ctx.createRadialGradient(haloX, haloY, 0, haloX, haloY, haloRadius);
    const haloAlpha = lerp(0.14 + pulse * 0.14, 0.18 + pulse * 0.1, mistFactor);
    if (mistFactor <= 0.55) {
      halo.addColorStop(0, `rgba(218, 232, 248, ${(haloAlpha * 0.9).toFixed(3)})`);
      halo.addColorStop(0.45, `rgba(212, 175, 55, ${(haloAlpha * 0.32).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(7, 14, 26, 0)');
    } else {
      halo.addColorStop(0, `rgba(255, 255, 255, ${haloAlpha.toFixed(3)})`);
      halo.addColorStop(0.5, `rgba(212, 175, 55, ${(haloAlpha * 0.25).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(220, 228, 236, 0)');
    }
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // 4. Multi-depth Parallax Fireflies / Luminous Bokeh Dust (reacts softly to vocal/bass)
    const speedBoost = 1 + pulse * 0.42;
    const particleCount = 44;
    for (let i = 0; i < particleCount; i++) {
      const seed = i * 23.17 + 4.9;
      const depth = i % 3; // 0 = far, 1 = mid, 2 = near bokeh
      const speedY = (depth === 0 ? 7 : depth === 1 ? 14 : 24) * speedBoost;
      const baseX = (Math.sin(seed * 1.43) * 0.5 + 0.5) * w;
      const baseY = (Math.cos(seed * 2.11) * 0.5 + 0.5) * h;

      const px = (baseX + Math.sin(time * (0.35 + depth * 0.14) + seed) * (12 + depth * 10) + w) % w;
      const py = (baseY - time * speedY + h * 12) % h;
      const radius = depth === 0 ? 1.0 : depth === 1 ? 1.9 : 3.4;
      const twinkle = 0.45 + 0.55 * Math.sin(time * (1.3 + (i % 5) * 0.35) + seed);
      const isGold = i % 3 === 0;

      const baseOpacity = (depth === 2 ? 0.26 : 0.42) * twinkle * (0.82 + vocalLevel * 0.35);

      ctx.beginPath();
      if (depth === 2) {
        const bg = ctx.createRadialGradient(px, py, 0, px, py, radius * 2.4);
        const col = isGold
          ? mistFactor > 0.5
            ? '168, 132, 42'
            : '212, 175, 55'
          : mistFactor > 0.5
            ? '52, 78, 108'
            : '232, 238, 245';
        bg.addColorStop(0, `rgba(${col}, ${(baseOpacity * 0.9).toFixed(3)})`);
        bg.addColorStop(1, `rgba(${col}, 0)`);
        ctx.fillStyle = bg;
        ctx.arc(px, py, radius * 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const col = isGold
          ? mistFactor > 0.5
            ? '158, 122, 34'
            : '222, 190, 88'
          : mistFactor > 0.5
            ? '38, 60, 86'
            : '232, 238, 245';
        ctx.fillStyle = `rgba(${col}, ${baseOpacity.toFixed(3)})`;
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [time, mistFactor, bassLevel, vocalLevel, safeCenterX, safeCenterY]);

  const grainSeed = (Math.floor(frame / 2) % 89) + 1;

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      {/* Crisp upscaled atmospheric canvas */}
      <canvas
        ref={canvasRef}
        width={540}
        height={960}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />

      {/* Subtle 4-corner Editorial Vignette (adapts softly to light/dark mood) */}
      <AbsoluteFill
        style={{
          background:
            mistFactor <= 0.5
              ? 'radial-gradient(ellipse 74% 66% at 50% 48%, rgba(0,0,0,0) 42%, rgba(4, 9, 18, 0.42) 82%, rgba(2, 5, 11, 0.72) 100%)'
              : 'radial-gradient(ellipse 76% 68% at 50% 48%, rgba(220,228,236,0) 48%, rgba(120, 138, 158, 0.22) 85%, rgba(78, 96, 118, 0.36) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Ultra-fine 35mm Film Grain (opacity 5%) */}
      <AbsoluteFill
        style={{
          opacity: 0.05,
          mixBlendMode: 'overlay',
          pointerEvents: 'none',
        }}
      >
        <svg width="100%" height="100%">
          <filter id={`ed-grain-${grainSeed}`}>
            <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves={2} seed={grainSeed} stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter={`url(#ed-grain-${grainSeed})`} />
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
