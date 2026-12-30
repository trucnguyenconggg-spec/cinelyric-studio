import type { EffectDensity, LyricPhrase, SceneCut, TimelineData, TypographyStyle } from '../types/timeline';

/**
 * Smoothly interpolate normalized RMS energy [0..1] at the given time in seconds.
 */
export function getEnergyAtTime(timeline: TimelineData, timeSec: number): number {
  const curve = timeline.energy_curve;
  if (!curve || curve.length === 0) return 0.45;
  const sr = timeline.energy_sample_rate || 10;
  const exactIdx = Math.max(0, timeSec * sr);
  const i0 = Math.min(curve.length - 1, Math.floor(exactIdx));
  const i1 = Math.min(curve.length - 1, i0 + 1);
  const frac = exactIdx - Math.floor(exactIdx);
  return curve[i0] * (1 - frac) + curve[i1] * frac;
}

/**
 * Compute sharp beat impulse [0..1] right after each beat/onset hit.
 * Decays exponentially over `decaySec` for punchy Beat Pump & Glitch reactivity.
 */
export function getBeatPulse(beats: number[], timeSec: number, decaySec = 0.22): number {
  if (!beats || beats.length === 0) return 0;
  // Binary search for the last beat <= timeSec
  let lo = 0;
  let hi = beats.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid] <= timeSec) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best < 0) return 0;
  const dt = timeSec - beats[best];
  if (dt < 0 || dt > decaySec * 2.5) return 0;
  return Math.exp(-dt / (decaySec * 0.42));
}

/**
 * Return true if `timeSec` falls within a detected drop / energy peak.
 */
export function isDropAtTime(timeline: TimelineData, timeSec: number): boolean {
  return timeline.energy_peaks.some((p) => timeSec >= p.start && timeSec <= p.end);
}

/**
 * Find the active scene cut and elapsed time since the cut started.
 */
export function getActiveSceneCut(
  cuts: SceneCut[],
  timeSec: number
): { cut: SceneCut | null; elapsed: number; remaining: number } {
  if (!cuts || cuts.length === 0) {
    return { cut: null, elapsed: timeSec, remaining: 999 };
  }
  for (let i = 0; i < cuts.length; i++) {
    const c = cuts[i];
    if (timeSec >= c.start && (timeSec < c.end || i === cuts.length - 1)) {
      return {
        cut: c,
        elapsed: Math.max(0, timeSec - c.start),
        remaining: Math.max(0, c.end - timeSec),
      };
    }
  }
  const last = cuts[cuts.length - 1];
  return { cut: last, elapsed: Math.max(0, timeSec - last.start), remaining: 0 };
}

/**
 * Effect intensity multiplier from user's chosen density.
 */
export function getDensityMultiplier(density: EffectDensity): number {
  if (density === 'subtle') return 0.55;
  if (density === 'intense') return 1.35;
  return 1.0;
}

/**
 * Resolve final typography style for a phrase, respecting backend assignment
 * while allowing dynamic adjustment if effect density is changed live in Preview.
 */
export function resolvePhraseStyle(phrase: LyricPhrase, density: EffectDensity): TypographyStyle {
  if (density === 'subtle' && phrase.style === 'glitch_impact' && !phrase.is_drop) {
    return 'cinematic_fade_blur';
  }
  if (density === 'intense' && phrase.is_drop && phrase.style === 'cinematic_fade_blur') {
    return 'glitch_impact';
  }
  return phrase.style;
}

/**
 * Deterministic pseudo-random [0..1] for flicker-free multi-threaded Remotion renders.
 */
export function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}
