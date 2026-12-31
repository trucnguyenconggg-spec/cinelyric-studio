/**
 * Vietnamese Lyric Parser (LRC + Plain Text) & Random Cinematic Style Mixer.
 * Includes 7 smooth kinetic typography styles (NO jitter/glitch), 4 cold color moods,
 * 3 bottom music visualizers, and 3-second Hook presets.
 */

export type SmoothTypographyStyle =
  | 'fade_blur'
  | 'push_up'
  | 'soft_bounce'
  | 'hero_serif'
  | 'karaoke_glow'
  | 'editorial_stack'
  | 'spotlight_float';

export type VisualizerStyle = 'ice_bars' | 'vinyl_disc' | 'liquid_wave';

export type ColorMood = 'ice_teal_noir' | 'midnight_slate' | 'arctic_mist' | 'deep_steel';

export type FilmTextureMode = 'cinema_35mm' | 'anamorphic_cold' | 'clean_crisp';

export type HookStyle = 'zoom_fade' | 'push_reveal' | 'soft_bounce';

export interface WordCue {
  word: string;
  start: number;
  end: number;
}

export interface PhraseCue {
  id: number;
  text: string;
  start: number;
  end: number;
  words: WordCue[];
  style: SmoothTypographyStyle;
  heroIndices: number[];
  align: 'left' | 'center' | 'right';
  isHighEnergy: boolean;
}

export interface RandomMixConfig {
  seed: number;
  colorMood: ColorMood;
  filmTexture: FilmTextureMode;
  visualizer: VisualizerStyle;
  hookStyle: HookStyle;
  label: string;
}

export const COLOR_MOODS: Record<
  ColorMood,
  {
    name: string;
    tintTop: string;
    tintBottom: string;
    accentGlow: string;
    accentPrimary: string;
    brightness: number;
  }
> = {
  ice_teal_noir: {
    name: 'Ice Teal Noir',
    tintTop: 'rgba(6, 28, 44, 0.42)',
    tintBottom: 'rgba(3, 14, 26, 0.62)',
    accentGlow: 'rgba(125, 211, 252, 0.85)',
    accentPrimary: '#7dd3fc',
    brightness: 0.62,
  },
  midnight_slate: {
    name: 'Midnight Slate',
    tintTop: 'rgba(10, 20, 42, 0.46)',
    tintBottom: 'rgba(4, 10, 24, 0.65)',
    accentGlow: 'rgba(165, 196, 255, 0.85)',
    accentPrimary: '#93c5fd',
    brightness: 0.6,
  },
  arctic_mist: {
    name: 'Arctic Mist',
    tintTop: 'rgba(8, 36, 48, 0.36)',
    tintBottom: 'rgba(5, 18, 28, 0.56)',
    accentGlow: 'rgba(94, 234, 212, 0.82)',
    accentPrimary: '#5eead4',
    brightness: 0.66,
  },
  deep_steel: {
    name: 'Deep Steel Blue',
    tintTop: 'rgba(12, 24, 38, 0.48)',
    tintBottom: 'rgba(2, 8, 16, 0.68)',
    accentGlow: 'rgba(186, 230, 253, 0.9)',
    accentPrimary: '#bae6fd',
    brightness: 0.58,
  },
};

export const VISUALIZER_LABELS: Record<VisualizerStyle, string> = {
  ice_bars: 'Sóng âm sắc băng lạnh',
  vinyl_disc: 'Đĩa than xoay + Sóng nhịp',
  liquid_wave: 'Sóng lụa mềm theo lời',
};

export const FILM_TEXTURE_LABELS: Record<FilmTextureMode, string> = {
  cinema_35mm: 'Nhiễu phim 35mm + Vệt sáng',
  anamorphic_cold: 'Sương lạnh điện ảnh + Bokeh',
  clean_crisp: 'Sắc nét tối giản',
};

const ALL_STYLES: SmoothTypographyStyle[] = [
  'fade_blur',
  'push_up',
  'soft_bounce',
  'hero_serif',
  'karaoke_glow',
  'editorial_stack',
  'spotlight_float',
];

const VI_STOPWORDS = new Set([
  'và', 'của', 'là', 'có', 'cho', 'với', 'những', 'các', 'một', 'trong',
  'khi', 'như', 'thì', 'mà', 'đã', 'đang', 'sẽ', 'về', 'từ', 'đến',
  'ở', 'tại', 'bởi', 'vì', 'nếu', 'hay', 'nhưng', 'lại', 'rồi', 'ta',
  'em', 'anh', 'tôi', 'chỉ', 'cũng', 'vẫn', 'để', 'này',
]);

export const DEFAULT_VIETNAMESE_LYRICS = `Đêm lạnh rơi trên phố vắng ánh đèn mờ
Gió cuốn đi từng ký ức không tên
Giữa màn sương xanh ta tìm lại nhịp tim
Chạm vào cơn mơ vỡ tan theo tiếng mưa
Đừng quay lưng khi ánh sáng dần phai
Chỉ còn lại dư âm lạnh giữa đêm dài`;

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Create a fresh randomized Dark Cold Cinematic mix configuration.
 */
export function generateRandomMix(seedInput?: number): RandomMixConfig {
  const seed = seedInput ?? Math.floor(Math.random() * 999999) + 1;
  const moods: ColorMood[] = ['ice_teal_noir', 'midnight_slate', 'arctic_mist', 'deep_steel'];
  const textures: FilmTextureMode[] = ['cinema_35mm', 'anamorphic_cold', 'clean_crisp'];
  const visualizers: VisualizerStyle[] = ['ice_bars', 'vinyl_disc', 'liquid_wave'];
  const hooks: HookStyle[] = ['zoom_fade', 'push_reveal', 'soft_bounce'];

  const colorMood = moods[Math.floor(seededRand(seed * 1.13) * moods.length)];
  const filmTexture = textures[Math.floor(seededRand(seed * 2.41) * textures.length)];
  const visualizer = visualizers[Math.floor(seededRand(seed * 3.77) * visualizers.length)];
  const hookStyle = hooks[Math.floor(seededRand(seed * 5.19) * hooks.length)];

  return {
    seed,
    colorMood,
    filmTexture,
    visualizer,
    hookStyle,
    label: `${COLOR_MOODS[colorMood].name} • ${VISUALIZER_LABELS[visualizer]}`,
  };
}

function pickHeroIndices(words: string[]): number[] {
  const n = words.length;
  if (n <= 1) return [0];
  if (n === 2) return [1];
  const scored = words.map((w, idx) => {
    const clean = w.replace(/[.,!?;:"'()[\]]/g, '').toLowerCase();
    let score = clean.length;
    if (VI_STOPWORDS.has(clean)) score *= 0.35;
    if (idx === n - 1) score += 2.8;
    return { score, idx };
  });
  scored.sort((a, b) => b.score - a.score);
  const primary = scored[0].idx;
  if (n >= 5 && Math.abs(scored[1].idx - primary) >= 2) {
    return [primary, scored[1].idx].sort((a, b) => a - b);
  }
  return [primary];
}

/**
 * Parse Vietnamese lyrics (supports both [mm:ss.xx] LRC format and plain text).
 * Reserves the first 3.0s for the Cinematic Hook unless LRC explicitly starts earlier.
 */
export function parseLyricsToCues(
  rawText: string,
  duration: number,
  energyCurve: number[],
  seed: number
): PhraseCue[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\[[a-zA-Z\s0-9]+\]$/.test(l));

  if (lines.length === 0) return [];

  const lrcRegex = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
  const lrcMatches = lines
    .map((line) => {
      const m = line.match(lrcRegex);
      if (!m) return null;
      const min = parseInt(m[1], 10);
      const sec = parseInt(m[2], 10);
      const ms = m[3] ? parseInt(m[3].padEnd(3, '0'), 10) : 0;
      return { time: min * 60 + sec + ms / 1000, text: m[4].trim() };
    })
    .filter((x): x is { time: number; text: string } => x !== null && x.text.length > 0);

  const isLrc = lrcMatches.length >= Math.max(1, Math.floor(lines.length * 0.5));
  const timedLines: Array<{ start: number; end: number; text: string }> = [];

  if (isLrc) {
    lrcMatches.sort((a, b) => a.time - b.time);
    for (let i = 0; i < lrcMatches.length; i++) {
      const start = lrcMatches[i].time;
      const nextStart = i + 1 < lrcMatches.length ? lrcMatches[i + 1].time : duration - 0.3;
      const end = Math.max(start + 0.8, Math.min(nextStart - 0.12, start + 5.2));
      timedLines.push({ start, end: Math.min(duration, end), text: lrcMatches[i].text });
    }
  } else {
    // Plain Vietnamese lyrics: start smoothly right after the 3-second Cinematic Hook
    const startAfterHook = Math.min(3.1, duration * 0.18);
    const endMargin = Math.min(0.6, duration * 0.05);
    const usableDur = Math.max(2.0, duration - startAfterHook - endMargin);

    // Split overly long lines (> 8 words) cleanly for social safe zone readability
    const normalizedLines: string[] = [];
    for (const line of lines) {
      const words = line.split(/\s+/).filter(Boolean);
      if (words.length <= 8) {
        normalizedLines.push(words.join(' '));
      } else {
        const mid = Math.ceil(words.length / 2);
        normalizedLines.push(words.slice(0, mid).join(' '));
        normalizedLines.push(words.slice(mid).join(' '));
      }
    }

    const totalWords = normalizedLines.reduce((acc, l) => acc + l.split(/\s+/).length, 0);
    let cursor = startAfterHook;

    for (const text of normalizedLines) {
      const wCount = text.split(/\s+/).length;
      const share = (wCount / Math.max(1, totalWords)) * usableDur;
      const segDur = Math.max(1.2, share * 0.9);
      timedLines.push({
        start: cursor,
        end: Math.min(duration - 0.15, cursor + segDur),
        text,
      });
      cursor += share;
    }
  }

  let lastStyle: SmoothTypographyStyle | null = null;
  const aligns: Array<'left' | 'center' | 'right'> = ['center', 'left', 'right'];

  return timedLines.map((item, idx) => {
    const wordsArr = item.text.split(/\s+/).filter(Boolean);
    const dur = Math.max(0.6, item.end - item.start);
    const wordStep = dur / Math.max(1, wordsArr.length);

    const words: WordCue[] = wordsArr.map((w, wIdx) => ({
      word: w,
      start: item.start + wIdx * wordStep,
      end: item.start + (wIdx + 0.92) * wordStep,
    }));

    const midT = (item.start + item.end) * 0.5;
    const bin = Math.min(energyCurve.length - 1, Math.max(0, Math.floor(midT * 10)));
    const energy = energyCurve[bin] ?? 0.5;
    const isHighEnergy = energy >= 0.62;

    // Pick smooth varied style based on seed & energy without repeating consecutively
    const highPool: SmoothTypographyStyle[] = ['soft_bounce', 'karaoke_glow', 'push_up', 'hero_serif'];
    const calmPool: SmoothTypographyStyle[] = ['fade_blur', 'hero_serif', 'editorial_stack', 'spotlight_float', 'push_up'];
    const pool = isHighEnergy ? highPool : calmPool;

    let style = pool[Math.floor(seededRand(seed + idx * 11.7) * pool.length)];
    if (style === lastStyle) {
      const allIdx = (ALL_STYLES.indexOf(style) + 1 + (idx % 2)) % ALL_STYLES.length;
      style = ALL_STYLES[allIdx];
    }
    lastStyle = style;

    return {
      id: idx,
      text: item.text,
      start: item.start,
      end: item.end,
      words,
      style,
      heroIndices: pickHeroIndices(wordsArr),
      align: aligns[idx % aligns.length],
      isHighEnergy,
    };
  });
}
