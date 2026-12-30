import React, { useEffect, useRef } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';

interface ProceduralBackgroundProps {
  energy: number;
  beatPulse: number;
  isDrop: boolean;
  sceneIndex: number;
}

/**
 * Dark Cold Cinematic Procedural Background (Canvas).
 * Renders deterministic drifting cold-teal/slate-blue volumetric mist,
 * subtle cinematic light beams, and ice-dust ambiance when assets/videos/ is empty.
 */
export const ProceduralBackground: React.FC<ProceduralBackgroundProps> = ({
  energy,
  beatPulse,
  isDrop,
  sceneIndex,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const time = frame / fps;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    // 1. Deep cold obsidian vertical gradient base
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0, '#03070e');
    baseGrad.addColorStop(0.45, '#071320');
    baseGrad.addColorStop(0.8, '#091826');
    baseGrad.addColorStop(1, '#02050a');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle scene-based hue shift within cold slate / steel / ice-teal palette
    const paletteShifts = [
      { r1: 22, g1: 78, b1: 112, r2: 46, g2: 118, b2: 156 },
      { r1: 18, g1: 68, b1: 98, r2: 72, g2: 126, b2: 164 },
      { r1: 28, g1: 86, b1: 118, r2: 96, g2: 164, b2: 196 },
      { r1: 16, g1: 58, b1: 94, r2: 56, g2: 132, b2: 158 },
    ];
    const pal = paletteShifts[sceneIndex % paletteShifts.length];

    // 2. Volumetric drifting fog plumes (5 layered radial clouds)
    ctx.globalCompositeOperation = 'screen';
    const intensityBoost = 0.72 + energy * 0.45 + beatPulse * (isDrop ? 0.42 : 0.2);

    const clouds = [
      { fx: 0.25, fy: 0.28, sx: 0.14, sy: 0.09, r: 0.65, phase: 0.0, primary: true },
      { fx: 0.78, fy: 0.42, sx: -0.11, sy: 0.12, r: 0.6, phase: 1.7, primary: false },
      { fx: 0.48, fy: 0.68, sx: 0.08, sy: -0.1, r: 0.72, phase: 3.1, primary: true },
      { fx: 0.2, fy: 0.82, sx: 0.13, sy: -0.07, r: 0.55, phase: 4.5, primary: false },
      { fx: 0.65, fy: 0.18, sx: -0.09, sy: 0.11, r: 0.52, phase: 5.8, primary: false },
    ];

    for (const c of clouds) {
      const cx = w * (c.fx + 0.18 * Math.sin(time * 0.35 + c.phase + sceneIndex * 0.7));
      const cy = h * (c.fy + 0.12 * Math.cos(time * 0.28 + c.phase * 1.3));
      const radius = Math.max(w, h) * c.r * (0.94 + beatPulse * 0.06);

      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      const r = c.primary ? pal.r1 : pal.r2;
      const gr = c.primary ? pal.g1 : pal.g2;
      const b = c.primary ? pal.b1 : pal.b2;
      const alpha = Math.min(0.45, (c.primary ? 0.22 : 0.16) * intensityBoost);

      g.addColorStop(0, `rgba(${r}, ${gr}, ${b}, ${alpha.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${r}, ${gr}, ${b}, ${(alpha * 0.42).toFixed(3)})`);
      g.addColorStop(1, 'rgba(4, 10, 18, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // 3. Diagonal cinematic cold light shaft
    ctx.save();
    const beamAngle = -0.32 + Math.sin(time * 0.22) * 0.06;
    ctx.translate(w * (0.5 + Math.sin(time * 0.18) * 0.16), h * 0.32);
    ctx.rotate(beamAngle);
    const beamGrad = ctx.createLinearGradient(-w * 0.35, 0, w * 0.35, 0);
    const beamAlpha = Math.min(0.26, (0.08 + energy * 0.09 + beatPulse * 0.08) * (isDrop ? 1.25 : 0.9));
    beamGrad.addColorStop(0, 'rgba(125, 211, 252, 0)');
    beamGrad.addColorStop(0.5, `rgba(148, 210, 238, ${beamAlpha.toFixed(3)})`);
    beamGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(-w * 0.35, -h * 0.8, w * 0.7, h * 1.6);
    ctx.restore();

    // 4. Floating cold atmospheric mist particles (deterministic)
    for (let i = 0; i < 36; i++) {
      const seed = i * 19.37 + 7.1;
      const baseX = (Math.sin(seed * 1.7) * 0.5 + 0.5) * w;
      const baseY = (Math.cos(seed * 2.3) * 0.5 + 0.5) * h;
      const speedY = 12 + (i % 5) * 6;
      const px = (baseX + Math.sin(time * 0.6 + seed) * 28 + w) % w;
      const py = (baseY - time * speedY + h * 10) % h;
      const size = 1.1 + (i % 4) * 0.75;
      const pAlpha = (0.14 + 0.18 * Math.sin(time * 1.4 + seed)) * (0.8 + beatPulse * 0.5);

      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(186, 230, 253, ${Math.max(0.03, pAlpha).toFixed(3)})`;
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
  }, [time, energy, beatPulse, isDrop, sceneIndex]);

  return (
    <AbsoluteFill>
      {/* Internal 540x960 canvas upscaled cleanly with soft GPU filtering for silky 60fps preview & fast render */}
      <canvas
        ref={canvasRef}
        width={540}
        height={960}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          filter: 'blur(0.5px)',
        }}
      />
    </AbsoluteFill>
  );
};
