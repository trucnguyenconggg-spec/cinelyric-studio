/**
 * Silky-Smooth 9:16 Dark Cold Cinematic Canvas Renderer (720x1280).
 * - Smooth continuous multi-clip cross-dissolve (ZERO screen jitter/shake)
 * - Upgraded 35mm Film Grain + Cold Light Leaks + Unified Dark Cold Grading
 * - 3-Second Cinematic Hook inside Social Safe Zone
 * - 7 Smooth Vietnamese Kinetic Typography styles inside Social Safe Zone
 * - Bottom Audio-Reactive Music Visualizer (Ice Bars / Spinning Vinyl / Liquid Wave)
 * - ZERO bottom progress bar
 */

import type { AudioAnalysis, SceneCutSegment } from './audioEngine';
import { COLOR_MOODS, type PhraseCue, type RandomMixConfig } from './lyricParser';

export const CANVAS_W = 720;
export const CANVAS_H = 1280;

// Strict Social Media Safe Zone (TikTok / Reels / Shorts)
const SAFE_LEFT = CANVAS_W * 0.09; // 65px
const SAFE_RIGHT = CANVAS_W * 0.85; // 612px (leaves 15% on right for TikTok/Reels icons)
const SAFE_WIDTH = SAFE_RIGHT - SAFE_LEFT; // 547px
const SAFE_CENTER_X = SAFE_LEFT + SAFE_WIDTH * 0.5;
const SAFE_TOP = CANVAS_H * 0.18;
const SAFE_BOTTOM = CANVAS_H * 0.72;
const SAFE_CENTER_Y = SAFE_TOP + (SAFE_BOTTOM - SAFE_TOP) * 0.48;

export const VIDEO_CLIP_FILES = [
  'videos/01_rain_cinematic.mp4',
  'videos/02_night_cinematic.mp4',
  'videos/03_fog_cinematic.mp4',
  'videos/04_rain_mood.mp4',
  'videos/05_ocean_cold.mp4',
  'videos/06_snow_night.mp4',
  'videos/07_city_lights.mp4',
  'videos/08_winter_mist.mp4',
];

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  timeSec: number;
  analysis: AudioAnalysis;
  phrases: PhraseCue[];
  mix: RandomMixConfig;
  hookTitle: string;
  hookSubtitle: string;
  videos: HTMLVideoElement[];
  freqData: Uint8Array;
  showSafeZoneGuide: boolean;
  grainCanvas: HTMLCanvasElement;
}

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number): number {
  const x = clamp(t);
  const c1 = 1.55;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/**
 * Generate a lightweight tileable 35mm organic film grain texture once.
 */
export function createGrainTexture(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const gctx = c.getContext('2d')!;
  const img = gctx.createImageData(c.width, c.height);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = Math.min(255, v + 10);
    data[i + 3] = 28; // subtle organic 35mm grain
  }
  gctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Helper to draw a video cover-fit with gentle, buttery-smooth slow Ken Burns drift (NO jitter!).
 */
function drawVideoSmooth(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement | undefined,
  alpha: number,
  localTime: number,
  sceneIndex: number
): boolean {
  if (!video || video.readyState < 2 || video.videoWidth === 0) return false;
  ctx.save();
  ctx.globalAlpha = clamp(alpha);
  // Gentle slow zoom 1.00 -> 1.07 over 5s, completely smooth
  const scale = 1.02 + Math.min(0.06, localTime * 0.014);
  const driftX = Math.sin(localTime * 0.35 + sceneIndex * 1.9) * 8;
  const driftY = Math.cos(localTime * 0.28 + sceneIndex) * 6;

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const fitScale = Math.max(CANVAS_W / vw, CANVAS_H / vh) * scale;
  const dw = vw * fitScale;
  const dh = vh * fitScale;
  const dx = (CANVAS_W - dw) * 0.5 + driftX;
  const dy = (CANVAS_H - dh) * 0.5 + driftY;

  ctx.drawImage(video, dx, dy, dw, dh);
  ctx.restore();
  return true;
}

/**
 * Procedural Dark Cold mist fallback when a video element is still buffering.
 */
function drawProceduralMist(ctx: CanvasRenderingContext2D, timeSec: number, energy: number): void {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#030811');
  grad.addColorStop(0.5, '#071726');
  grad.addColorStop(1, '#02050a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 4; i++) {
    const cx = CANVAS_W * (0.25 + 0.5 * (Math.sin(timeSec * 0.28 + i * 1.7) * 0.5 + 0.5));
    const cy = CANVAS_H * (0.22 + 0.55 * (Math.cos(timeSec * 0.21 + i * 2.1) * 0.5 + 0.5));
    const r = 360 + i * 65;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const a = 0.14 + energy * 0.08;
    rg.addColorStop(0, `rgba(56, 189, 248, ${a.toFixed(3)})`);
    rg.addColorStop(1, 'rgba(4, 12, 22, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
  ctx.restore();
}

/**
 * Word-wrap helper keeping text cleanly inside Social Safe Zone width.
 */
function wrapWordsToLines(
  ctx: CanvasRenderingContext2D,
  words: string[],
  maxWidth: number
): Array<{ words: string[]; indices: number[] }> {
  const lines: Array<{ words: string[]; indices: number[] }> = [];
  let curWords: string[] = [];
  let curIndices: number[] = [];

  for (let i = 0; i < words.length; i++) {
    const candidate = [...curWords, words[i]].join(' ');
    if (curWords.length > 0 && ctx.measureText(candidate).width > maxWidth) {
      lines.push({ words: curWords, indices: curIndices });
      curWords = [words[i]];
      curIndices = [i];
    } else {
      curWords.push(words[i]);
      curIndices.push(i);
    }
  }
  if (curWords.length > 0) {
    lines.push({ words: curWords, indices: curIndices });
  }
  return lines;
}

/**
 * Render the 3-Second Cinematic Hook (0.0s - 3.0s) strictly inside the Social Safe Zone.
 */
function drawHook3s(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  hookTitle: string,
  hookSubtitle: string,
  mix: RandomMixConfig
): void {
  if (timeSec > 3.15) return;
  const mood = COLOR_MOODS[mix.colorMood];

  const enterP = easeOutCubic(timeSec / 0.72);
  const exitP = timeSec > 2.45 ? 1 - easeOutCubic((timeSec - 2.45) / 0.65) : 1;
  const alpha = clamp(enterP * exitP);
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  let offsetY = 0;
  let scale = 1;
  if (mix.hookStyle === 'push_reveal') {
    offsetY = (1 - enterP) * 44;
  } else if (mix.hookStyle === 'soft_bounce') {
    scale = 0.86 + 0.14 * easeOutBack(timeSec / 0.78);
  } else {
    // zoom_fade
    scale = 0.94 + 0.06 * enterP + timeSec * 0.012;
  }

  ctx.translate(SAFE_CENTER_X, SAFE_CENTER_Y - 12 + offsetY);
  ctx.scale(scale, scale);

  // Subtle top pill tag
  ctx.font = '600 16px "Montserrat", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = mood.accentPrimary;
  ctx.shadowColor = mood.accentGlow;
  ctx.shadowBlur = 14;
  ctx.fillText(hookSubtitle.toUpperCase(), 0, -78);

  // Glowing horizontal accent line
  const lineW = 120 * enterP;
  const lineGrad = ctx.createLinearGradient(-lineW, 0, lineW, 0);
  lineGrad.addColorStop(0, 'rgba(125,211,252,0)');
  lineGrad.addColorStop(0.5, mood.accentPrimary);
  lineGrad.addColorStop(1, 'rgba(125,211,252,0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(-lineW, -54, lineW * 2, 2);

  // Bold Hook Title (wrapped safely inside SAFE_WIDTH)
  ctx.font = 'italic 700 46px "Playfair Display", "Be Vietnam Pro", serif';
  ctx.fillStyle = '#f0f9ff';
  ctx.shadowColor = mood.accentGlow;
  ctx.shadowBlur = 26;

  const titleWords = (hookTitle.trim() || 'Đêm Lạnh Điện Ảnh').split(/\s+/);
  const lines = wrapWordsToLines(ctx, titleWords, SAFE_WIDTH - 24);
  const lineH = 60;
  const startY = -((lines.length - 1) * lineH) * 0.5 + 8;

  lines.forEach((line, idx) => {
    ctx.fillText(line.words.join(' '), 0, startY + idx * lineH);
  });

  ctx.restore();
}

/**
 * Render active Vietnamese lyric phrase using 7 smooth, varied Kinetic Typography styles
 * strictly inside the Social Media Safe Zone.
 */
function drawActiveLyric(
  ctx: CanvasRenderingContext2D,
  phrase: PhraseCue,
  timeSec: number,
  mix: RandomMixConfig
): void {
  const mood = COLOR_MOODS[mix.colorMood];
  const exitAlpha = timeSec > phrase.end - 0.14 ? 1 - easeOutCubic((timeSec - (phrase.end - 0.14)) / 0.38) : 1;
  if (exitAlpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = clamp(exitAlpha);
  ctx.textBaseline = 'middle';

  const words = phrase.words;
  const wordTexts = words.map((w) => w.word);
  const heroSet = new Set(phrase.heroIndices);

  // Choose base typography metrics by style
  const style = phrase.style;

  if (style === 'editorial_stack') {
    // 2-3 staggered editorial lines (left / right / center) inside safe zone
    const lineCount = words.length >= 6 ? 3 : words.length >= 3 ? 2 : 1;
    const chunk = Math.ceil(words.length / lineCount);
    const groups: PhraseCue['words'][] = [];
    for (let i = 0; i < words.length; i += chunk) {
      groups.push(words.slice(i, i + chunk));
    }

    const lineH = 58;
    const baseY = SAFE_CENTER_Y - ((groups.length - 1) * lineH) * 0.5;
    const aligns: CanvasTextAlign[] =
      phrase.align === 'left'
        ? ['left', 'right', 'center']
        : phrase.align === 'right'
          ? ['right', 'left', 'right']
          : ['center', 'left', 'right'];

    // Subtle ice hairline above first line
    const barP = easeOutCubic((timeSec - phrase.start) / 0.45);
    ctx.fillStyle = mood.accentPrimary;
    ctx.globalAlpha = exitAlpha * 0.7;
    ctx.fillRect(SAFE_LEFT + 12, baseY - 44, 72 * barP, 2);

    groups.forEach((grp, lIdx) => {
      const lStart = grp[0]?.start ?? phrase.start;
      const p = easeOutCubic((timeSec - (lStart - 0.06)) / 0.38);
      if (p <= 0.01) return;

      const isAccent = lIdx === groups.length - 1 && groups.length > 1;
      const align = aligns[lIdx % aligns.length];
      const anchorX = align === 'left' ? SAFE_LEFT + 10 : align === 'right' ? SAFE_RIGHT - 10 : SAFE_CENTER_X;
      const slideX = align === 'left' ? (1 - p) * -22 : align === 'right' ? (1 - p) * 22 : 0;

      ctx.save();
      ctx.globalAlpha = exitAlpha * p;
      ctx.textAlign = align;
      ctx.font = isAccent
        ? 'italic 600 42px "Cormorant Garamond", "Playfair Display", serif'
        : '500 30px "Montserrat", "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = isAccent ? '#e0f4ff' : 'rgba(234, 244, 252, 0.92)';
      ctx.shadowColor = isAccent ? mood.accentGlow : 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = isAccent ? 20 : 10;
      const txt = grp.map((w) => w.word).join(' ');
      ctx.fillText(isAccent ? txt : txt.toUpperCase(), anchorX + slideX, baseY + lIdx * lineH, SAFE_WIDTH - 20);
      ctx.restore();
    });

    ctx.restore();
    return;
  }

  // Word-by-word layout inside SAFE_WIDTH for the other 6 smooth styles
  const baseFont =
    style === 'hero_serif'
      ? '400 33px "Be Vietnam Pro", sans-serif'
      : style === 'karaoke_glow'
        ? '600 37px "Be Vietnam Pro", sans-serif'
        : style === 'soft_bounce'
          ? '600 36px "Be Vietnam Pro", sans-serif'
          : style === 'push_up'
            ? '500 36px "Be Vietnam Pro", sans-serif'
            : '300 36px "Be Vietnam Pro", sans-serif';

  ctx.font = baseFont;
  const wrapped = wrapWordsToLines(ctx, wordTexts, SAFE_WIDTH - 28);
  const lineH = style === 'hero_serif' ? 62 : 54;
  const startY = SAFE_CENTER_Y - ((wrapped.length - 1) * lineH) * 0.5;
  const useScript = phrase.id % 2 === 1;

  wrapped.forEach((line, lIdx) => {
    // Measure each word with its actual font so horizontal centering is pixel-perfect
    const metrics = line.indices.map((wIdx) => {
      const isHero = style === 'hero_serif' && heroSet.has(wIdx);
      const font = isHero
        ? useScript
          ? '700 50px "Dancing Script", cursive'
          : 'italic 700 46px "Playfair Display", serif'
        : baseFont;
      ctx.font = font;
      const w = ctx.measureText(words[wIdx].word).width;
      return { wIdx, font, width: w, isHero };
    });

    const gap = style === 'fade_blur' ? 14 + clamp((timeSec - phrase.start) / 3) * 5 : 13;
    const totalW = metrics.reduce((acc, m) => acc + m.width, 0) + gap * Math.max(0, metrics.length - 1);
    let cursorX = SAFE_CENTER_X - totalW * 0.5;
    const lineY = startY + lIdx * lineH;

    metrics.forEach((m) => {
      const wc = words[m.wIdx];
      const cx = cursorX + m.width * 0.5;
      cursorX += m.width + gap;

      ctx.save();
      ctx.font = m.font;
      ctx.textAlign = 'center';

      if (style === 'karaoke_glow') {
        const enterAll = easeOutCubic((timeSec - (phrase.start - 0.2)) / 0.28);
        const isCurrent = timeSec >= wc.start && timeSec <= wc.end + 0.1;
        const hasSung = timeSec >= wc.start;
        const glowP = easeOutCubic((timeSec - (wc.start - 0.04)) / 0.16);
        const wordAlpha = enterAll * (hasSung ? 0.34 + 0.66 * glowP : 0.3);
        const sc = isCurrent ? 1.07 : 1.0;

        ctx.globalAlpha = exitAlpha * wordAlpha;
        ctx.translate(cx, lineY);
        ctx.scale(sc, sc);
        ctx.fillStyle = isCurrent ? '#ffffff' : hasSung ? '#dcf2ff' : 'rgba(203, 224, 240, 0.85)';
        ctx.shadowColor = isCurrent ? mood.accentGlow : 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = isCurrent ? 24 : hasSung ? 12 : 4;
        ctx.fillText(wc.word, 0, 0);
      } else if (style === 'soft_bounce') {
        const p = clamp((timeSec - (wc.start - 0.04)) / 0.34);
        if (p <= 0.001) {
          ctx.restore();
          return;
        }
        const b = easeOutBack(p);
        const sc = 0.72 + 0.28 * b;
        const dy = (1 - b) * 18;

        ctx.globalAlpha = exitAlpha * clamp(p * 1.4);
        ctx.translate(cx, lineY + dy);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#f0f9ff';
        ctx.shadowColor = mood.accentGlow;
        ctx.shadowBlur = 16;
        ctx.fillText(wc.word, 0, 0);
      } else if (style === 'push_up') {
        const p = easeOutCubic((timeSec - (wc.start - 0.06)) / 0.36);
        if (p <= 0.001) {
          ctx.restore();
          return;
        }
        // Soft masked slide up
        ctx.beginPath();
        ctx.rect(SAFE_LEFT - 10, lineY - 34, SAFE_WIDTH + 20, 68);
        ctx.clip();

        ctx.globalAlpha = exitAlpha * p;
        ctx.fillStyle = '#eef7ff';
        ctx.shadowColor = 'rgba(125, 211, 252, 0.45)';
        ctx.shadowBlur = 14;
        ctx.fillText(wc.word, cx, lineY + (1 - p) * 38);
      } else if (style === 'hero_serif') {
        const p = easeOutCubic((timeSec - (wc.start - 0.06)) / 0.36);
        if (p <= 0.001) {
          ctx.restore();
          return;
        }
        const dy = (1 - p) * (m.isHero ? 22 : 12);
        ctx.globalAlpha = exitAlpha * p;
        ctx.fillStyle = m.isHero ? '#e0f4ff' : 'rgba(226, 238, 248, 0.85)';
        ctx.shadowColor = m.isHero ? mood.accentGlow : 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = m.isHero ? 26 : 10;
        ctx.fillText(wc.word, cx, lineY + dy);
      } else if (style === 'spotlight_float') {
        const p = easeOutCubic((timeSec - (wc.start - 0.08)) / 0.42);
        if (p <= 0.001) {
          ctx.restore();
          return;
        }
        const floatY = Math.sin(timeSec * 2.2 + m.wIdx * 0.7) * 3.5;
        ctx.globalAlpha = exitAlpha * p;
        ctx.fillStyle = '#f4faff';
        ctx.shadowColor = mood.accentGlow;
        ctx.shadowBlur = 20;
        ctx.fillText(wc.word, cx, lineY + (1 - p) * 14 + floatY);
      } else {
        // fade_blur: dreamy fade & subtle soft-focus bloom
        const p = easeOutCubic((timeSec - (wc.start - 0.06)) / 0.42);
        if (p <= 0.001) {
          ctx.restore();
          return;
        }
        const dy = (1 - p) * 16;
        ctx.globalAlpha = exitAlpha * p;
        ctx.fillStyle = '#ebf5ff';
        ctx.shadowColor = mood.accentGlow;
        ctx.shadowBlur = 8 + (1 - p) * 24;
        ctx.fillText(wc.word, cx, lineY + dy);
      }

      ctx.restore();
    });
  });

  ctx.restore();
}

/**
 * Render the Bottom Music Visualizer (replaces progress bar completely).
 * 3 selectable styles:
 * - ice_bars: Symmetric glowing ice-blue audio spectrum bars
 * - vinyl_disc: Sleek spinning dark vinyl record + audio-reactive cyan halo
 * - liquid_wave: Smooth glowing liquid vocal wave ribbons
 */
function drawBottomVisualizer(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  freqData: Uint8Array,
  energy: number,
  mix: RandomMixConfig
): void {
  const mood = COLOR_MOODS[mix.colorMood];
  const centerX = CANVAS_W * 0.5;
  const baseY = CANVAS_H * 0.835; // Cleanly below lyric safe zone, above bottom edge

  // Compute average vocal/bass amplitude from real AnalyserNode (with graceful ambient fallback when paused)
  let sum = 0;
  for (let i = 2; i < Math.min(48, freqData.length); i++) {
    sum += freqData[i];
  }
  const liveLevel = sum / (46 * 255);
  const effectiveLevel = liveLevel > 0.01 ? liveLevel : 0.12 + energy * 0.35;

  ctx.save();

  if (mix.visualizer === 'vinyl_disc') {
    const radius = 52;
    const pulseR = radius + 8 + effectiveLevel * 24;

    // Outer audio-reactive glowing pulse ring
    ctx.beginPath();
    ctx.arc(centerX, baseY, pulseR, 0, Math.PI * 2);
    ctx.strokeStyle = mood.accentPrimary;
    ctx.globalAlpha = 0.25 + effectiveLevel * 0.55;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = mood.accentGlow;
    ctx.shadowBlur = 18;
    ctx.stroke();

    // Radial mini spectrum ticks around the vinyl
    const ticks = 36;
    for (let i = 0; i < ticks; i++) {
      const ang = (i / ticks) * Math.PI * 2 + timeSec * 0.45;
      const bin = freqData[(i * 2) % Math.max(1, freqData.length)] ?? 0;
      const mag = bin > 0 ? (bin / 255) * 20 : (0.25 + 0.25 * Math.sin(timeSec * 5 + i)) * 12 * effectiveLevel;
      const r0 = radius + 6;
      const r1 = r0 + 3 + mag;
      ctx.beginPath();
      ctx.moveTo(centerX + Math.cos(ang) * r0, baseY + Math.sin(ang) * r0);
      ctx.lineTo(centerX + Math.cos(ang) * r1, baseY + Math.sin(ang) * r1);
      ctx.strokeStyle = '#bae6fd';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Spinning dark cold vinyl disc
    ctx.save();
    ctx.globalAlpha = 0.94;
    ctx.translate(centerX, baseY);
    ctx.rotate(timeSec * 1.15);

    const discGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, radius);
    discGrad.addColorStop(0, '#0f2740');
    discGrad.addColorStop(0.32, '#06101c');
    discGrad.addColorStop(0.85, '#0b1829');
    discGrad.addColorStop(1, '#1e3a5f');
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = discGrad;
    ctx.fill();

    // Vinyl grooves
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
    ctx.lineWidth = 1;
    for (let r = 22; r <= 46; r += 6) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Highlight sheen rotating on vinyl
    ctx.beginPath();
    ctx.arc(0, 0, radius - 2, -0.4, 0.45);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Glowing center spindle
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = mood.accentPrimary;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#030811';
    ctx.fill();
    ctx.restore();
  } else if (mix.visualizer === 'liquid_wave') {
    const waveW = 420;
    const startX = centerX - waveW * 0.5;
    const layers = [
      { color: mood.accentPrimary, alpha: 0.85, freq: 0.024, speed: 3.4, amp: 34 },
      { color: '#e0f2fe', alpha: 0.55, freq: 0.036, speed: -2.6, amp: 24 },
      { color: '#38bdf8', alpha: 0.35, freq: 0.018, speed: 1.9, amp: 42 },
    ];

    layers.forEach((layer) => {
      ctx.beginPath();
      for (let x = 0; x <= waveW; x += 6) {
        const norm = x / waveW;
        const envelope = Math.sin(norm * Math.PI); // taper smoothly to 0 at edges
        const binIdx = Math.floor(norm * 40) + 2;
        const binVal = (freqData[binIdx] ?? 0) / 255;
        const dynamicAmp = (binVal > 0.01 ? binVal : effectiveLevel) * layer.amp + 4;
        const y =
          baseY +
          Math.sin(x * layer.freq + timeSec * layer.speed) * dynamicAmp * envelope;
        if (x === 0) ctx.moveTo(startX + x, y);
        else ctx.lineTo(startX + x, y);
      }
      ctx.strokeStyle = layer.color;
      ctx.globalAlpha = layer.alpha;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = mood.accentGlow;
      ctx.shadowBlur = 14;
      ctx.stroke();
    });
  } else {
    // ice_bars: Symmetric glowing ice-blue spectrum bars dancing to audio & vocals
    const halfBars = 18;
    const barW = 5;
    const gap = 6;
    const step = barW + gap;

    ctx.shadowColor = mood.accentGlow;
    ctx.shadowBlur = 14;

    for (let i = 0; i < halfBars; i++) {
      const bin = freqData[i * 2 + 2] ?? 0;
      const fallback = (Math.sin(timeSec * 5.2 + i * 0.55) * 0.5 + 0.5) * effectiveLevel * 0.85;
      const norm = bin > 0 ? bin / 255 : fallback;
      const taper = 1 - (i / halfBars) * 0.55;
      const h = Math.max(6, norm * 74 * taper + 5);

      const barGrad = ctx.createLinearGradient(0, baseY - h * 0.5, 0, baseY + h * 0.5);
      barGrad.addColorStop(0, '#e0f4ff');
      barGrad.addColorStop(0.5, mood.accentPrimary);
      barGrad.addColorStop(1, 'rgba(56, 189, 248, 0.25)');
      ctx.fillStyle = barGrad;
      ctx.globalAlpha = 0.85;

      const xRight = centerX + i * step + 3;
      const xLeft = centerX - (i + 1) * step - 3 + gap;

      ctx.beginPath();
      ctx.roundRect(xRight, baseY - h * 0.5, barW, h, 4);
      ctx.roundRect(xLeft, baseY - h * 0.5, barW, h, 4);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Main per-frame 9:16 Cinema Canvas Render function.
 */
export function renderCinematicFrame(params: RenderFrameParams): void {
  const {
    ctx,
    timeSec,
    analysis,
    phrases,
    mix,
    hookTitle,
    hookSubtitle,
    videos,
    freqData,
    showSafeZoneGuide,
    grainCanvas,
  } = params;

  const mood = COLOR_MOODS[mix.colorMood];
  const bin = Math.min(analysis.energyCurve.length - 1, Math.max(0, Math.floor(timeSec * 10)));
  const energy = analysis.energyCurve[bin] ?? 0.45;

  // 1. Find active & previous scene cuts for buttery-smooth 0.75s cross-dissolve
  const cuts = analysis.sceneCuts;
  let activeIdx = 0;
  for (let i = 0; i < cuts.length; i++) {
    if (timeSec >= cuts[i].start && (timeSec < cuts[i].end || i === cuts.length - 1)) {
      activeIdx = i;
      break;
    }
  }
  const activeCut: SceneCutSegment | undefined = cuts[activeIdx];
  const prevCut: SceneCutSegment | undefined = activeIdx > 0 ? cuts[activeIdx - 1] : undefined;

  const crossFadeDur = 0.75;
  const elapsedInCut = activeCut ? Math.max(0, timeSec - activeCut.start) : 0;
  const blendP = prevCut && elapsedInCut < crossFadeDur ? easeOutCubic(elapsedInCut / crossFadeDur) : 1;

  // Draw background video(s) or procedural fallback
  ctx.fillStyle = '#02050a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  let drewAnyVideo = false;
  if (prevCut && blendP < 0.99) {
    const prevVid = videos[prevCut.videoIndex % Math.max(1, videos.length)];
    drewAnyVideo = drawVideoSmooth(ctx, prevVid, 1, timeSec - prevCut.start, prevCut.index) || drewAnyVideo;
  }
  if (activeCut) {
    const curVid = videos[activeCut.videoIndex % Math.max(1, videos.length)];
    drewAnyVideo = drawVideoSmooth(ctx, curVid, blendP, elapsedInCut, activeCut.index) || drewAnyVideo;
  }
  if (!drewAnyVideo) {
    drawProceduralMist(ctx, timeSec, energy);
  }

  // 2. Unified Dark Cold Cinematic Color Grading + Dim Scrim + Deep 4-Corner Vignette
  const gradeGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  gradeGrad.addColorStop(0, mood.tintTop);
  gradeGrad.addColorStop(0.5, 'rgba(6, 22, 38, 0.34)');
  gradeGrad.addColorStop(1, mood.tintBottom);
  ctx.fillStyle = gradeGrad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const vig = ctx.createRadialGradient(
    CANVAS_W * 0.5,
    CANVAS_H * 0.46,
    CANVAS_W * 0.22,
    CANVAS_W * 0.5,
    CANVAS_H * 0.5,
    CANVAS_H * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.68, 'rgba(2, 7, 15, 0.48)');
  vig.addColorStop(1, 'rgba(1, 3, 8, 0.86)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // 3. Upgraded Film Texture (35mm Grain, Cold Light Leaks, Subtle Bokeh Mist)
  if (mix.filmTexture !== 'clean_crisp') {
    // Drifting cold atmospheric light leak
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const lx = CANVAS_W * (0.16 + 0.14 * Math.sin(timeSec * 0.42));
    const ly = CANVAS_H * (0.2 + 0.1 * Math.cos(timeSec * 0.33));
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 340);
    lg.addColorStop(0, 'rgba(125, 211, 252, 0.18)');
    lg.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Floating soft ice dust motes
    for (let i = 0; i < 16; i++) {
      const s = i * 27.3 + 5.1;
      const px = ((Math.sin(s) * 0.5 + 0.5) * CANVAS_W + Math.sin(timeSec * 0.5 + s) * 18 + CANVAS_W) % CANVAS_W;
      const py = (((Math.cos(s * 1.4) * 0.5 + 0.5) * CANVAS_H - timeSec * (18 + (i % 4) * 8)) % CANVAS_H + CANVAS_H) % CANVAS_H;
      const sz = 1.6 + (i % 3) * 1.1;
      ctx.beginPath();
      ctx.arc(px, py, sz, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(214, 240, 255, ${(0.18 + 0.14 * Math.sin(timeSec * 1.6 + s)).toFixed(2)})`;
      ctx.fill();
    }
    ctx.restore();

    // Organic 35mm Film Grain (shifted every 2 frames for true analog cinema feel)
    if (mix.filmTexture === 'cinema_35mm') {
      ctx.save();
      const tick = Math.floor(timeSec * 15);
      const ox = -((tick * 53) % 128);
      const oy = -((tick * 89) % 128);
      const pat = ctx.createPattern(grainCanvas, 'repeat');
      if (pat) {
        ctx.translate(ox, oy);
        ctx.fillStyle = pat;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(-ox, -oy, CANVAS_W, CANVAS_H);
      }
      ctx.restore();
    }
  }

  // 4. 3-Second Cinematic Hook (0.0s - 3.0s)
  drawHook3s(ctx, timeSec, hookTitle, hookSubtitle, mix);

  // 5. Active Kinetic Typography (strictly inside Social Safe Zone)
  const activePhrase = phrases.find((p) => timeSec >= p.start - 0.18 && timeSec <= p.end + 0.36);
  if (activePhrase && timeSec >= 2.85) {
    drawActiveLyric(ctx, activePhrase, timeSec, mix);
  }

  // 6. Bottom Audio-Reactive Music Visualizer (NO progress bar!)
  drawBottomVisualizer(ctx, timeSec, freqData, energy, mix);

  // 7. Optional Preview-Only Social Safe Zone Guide
  if (showSafeZoneGuide) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(SAFE_LEFT, SAFE_TOP, SAFE_WIDTH, SAFE_BOTTOM - SAFE_TOP);
    ctx.font = '500 13px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.75)';
    ctx.textAlign = 'left';
    ctx.fillText('Vùng an toàn TikTok / Reels (ẩn khi xuất)', SAFE_LEFT + 8, SAFE_TOP + 18);
    ctx.restore();
  }
}
