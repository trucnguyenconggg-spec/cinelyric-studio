export type EditorialTheme = 'midnight_ink' | 'mist_light';

export interface EditorialWord {
  word: string;
  start: number;
  end: number;
}

export interface EditorialCue {
  id: number;
  text: string;
  lines: string[];
  hero_phrases: string[];
  hero_indices: number[];
  theme: EditorialTheme;
  start: number;
  end: number;
  words: EditorialWord[];
}

export interface AudioReactiveData {
  sample_rate_hz: number;
  bass: number[];
  vocal: number[];
}

export interface EditorialConfig {
  song_title: string;
  artist_name: string;
  duration: number;
  fps: number;
  width: 1080;
  height: 1920;
  audioFile: string;
  audioReactive: AudioReactiveData;
  cues: EditorialCue[];
  debugSafeZone?: boolean;
}

export interface EditorialVideoProps {
  config: EditorialConfig;
  [key: string]: unknown;
}

/**
 * Fixed 9:16 (1080x1920) Social Safe-Zone constants (TikTok / Reels / Shorts).
 */
export const EDITORIAL_FRAME = {
  WIDTH: 1080,
  HEIGHT: 1920,
  SAFE_TOP: Math.round(1920 * 0.18), // 346px (18%)
  SAFE_BOTTOM: Math.round(1920 * 0.28), // 538px (28%)
  SAFE_LEFT: Math.round(1080 * 0.10), // 108px (10%)
  SAFE_RIGHT: Math.round(1080 * 0.16), // 173px (16%)
  TITLE_TOP: Math.round(1920 * 0.128), // 246px (12.8%)
} as const;
