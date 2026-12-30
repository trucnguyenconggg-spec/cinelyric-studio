export type TypographyStyle =
  | 'cinematic_fade_blur'
  | 'hero_keyword_mix'
  | 'karaoke_glow'
  | 'glitch_impact'
  | 'stacked_minimalist';

export type TransitionType = 'none' | 'hard_cut' | 'beat_pump' | 'flash_cut' | 'cross_dissolve';

export type EffectDensity = 'subtle' | 'balanced' | 'intense';

export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

export interface LyricPhrase {
  id: number;
  text: string;
  start: number;
  end: number;
  words: WordTimestamp[];
  energy: number;
  is_drop: boolean;
  style: TypographyStyle;
  hero_indices: number[];
  alignment: 'left' | 'center' | 'right';
}

export interface EnergyPeak {
  start: number;
  end: number;
  intensity: number;
}

export interface SceneCut {
  index: number;
  start: number;
  end: number;
  is_drop: boolean;
  transition: TransitionType;
}

export interface VideoSegment {
  index: number;
  start: number;
  end: number;
  transition: TransitionType;
  is_drop: boolean;
  video_url: string;
  filename: string;
  clip_start: number;
  clip_duration: number;
  loop: boolean;
}

export interface OverlaySettings {
  film_grain: boolean;
  vhs_scanlines: boolean;
  cold_light_leaks: boolean;
  letterbox: boolean;
}

export interface GradingSettings {
  brightness: number;
  contrast: number;
  saturate: number;
  vignette_strength: number;
}

export interface TimelineData {
  version: string;
  job_id: string;
  title: string;
  fps: 30 | 60;
  width: number;
  height: number;
  duration: number;
  audio: {
    url: string;
    preset: string;
    speed_factor: number;
    tempo: number;
  };
  visual: {
    effect_density: EffectDensity;
    use_procedural_bg: boolean;
    video_asset_count: number;
    overlays: OverlaySettings;
    grading: GradingSettings;
  };
  beats: number[];
  onsets: number[];
  energy_sample_rate: number;
  energy_curve: number[];
  energy_peaks: EnergyPeak[];
  scene_cuts: SceneCut[];
  video_segments: VideoSegment[];
  alignment_mode: string;
  phrases: LyricPhrase[];
}

export interface CineLyricProps {
  timeline: TimelineData;
  [key: string]: unknown;
}

export const DEFAULT_DEMO_TIMELINE: TimelineData = {
  version: '1.0',
  job_id: 'preview_default',
  title: 'CineLyric Studio — Dark Cold Preview',
  fps: 30,
  width: 1080,
  height: 1920,
  duration: 12,
  audio: {
    url: '',
    preset: 'cinematic_reverb',
    speed_factor: 1.0,
    tempo: 105,
  },
  visual: {
    effect_density: 'balanced',
    use_procedural_bg: false,
    video_asset_count: 4,
    overlays: {
      film_grain: true,
      vhs_scanlines: true,
      cold_light_leaks: true,
      letterbox: false,
    },
    grading: {
      brightness: 0.64,
      contrast: 1.18,
      saturate: 0.56,
      vignette_strength: 0.72,
    },
  },
  beats: [0.5, 1.07, 1.64, 2.21, 2.78, 3.35, 3.92, 4.49, 5.06, 5.63, 6.2, 6.77, 7.34, 7.91, 8.48, 9.05, 9.62, 10.19, 10.76, 11.33],
  onsets: [0.5, 1.64, 2.78, 3.92, 5.06, 6.2, 6.77, 7.34, 7.91, 8.48, 9.05, 9.62],
  energy_sample_rate: 10,
  energy_curve: Array.from({ length: 120 }, (_, i) => (i >= 60 ? 0.85 : 0.35 + (i / 120) * 0.25)),
  energy_peaks: [{ start: 6.0, end: 11.5, intensity: 0.86 }],
  scene_cuts: [
    { index: 0, start: 0, end: 3.35, is_drop: false, transition: 'none' },
    { index: 1, start: 3.35, end: 6.2, is_drop: false, transition: 'cross_dissolve' },
    { index: 2, start: 6.2, end: 9.05, is_drop: true, transition: 'flash_cut' },
    { index: 3, start: 9.05, end: 12.0, is_drop: true, transition: 'beat_pump' },
  ],
  video_segments: [
    {
      index: 0,
      start: 0,
      end: 3.35,
      transition: 'none',
      is_drop: false,
      video_url: '/assets/videos/01_rain_cinematic.mp4',
      filename: '01_rain_cinematic.mp4',
      clip_start: 4.0,
      clip_duration: 48.0,
      loop: false,
    },
    {
      index: 1,
      start: 3.35,
      end: 6.2,
      transition: 'cross_dissolve',
      is_drop: false,
      video_url: '/assets/videos/02_night_cinematic.mp4',
      filename: '02_night_cinematic.mp4',
      clip_start: 2.0,
      clip_duration: 15.0,
      loop: false,
    },
    {
      index: 2,
      start: 6.2,
      end: 9.05,
      transition: 'flash_cut',
      is_drop: true,
      video_url: '/assets/videos/03_fog_cinematic.mp4',
      filename: '03_fog_cinematic.mp4',
      clip_start: 6.0,
      clip_duration: 59.96,
      loop: false,
    },
    {
      index: 3,
      start: 9.05,
      end: 12.0,
      transition: 'beat_pump',
      is_drop: true,
      video_url: '/assets/videos/04_rain_mood.mp4',
      filename: '04_rain_mood.mp4',
      clip_start: 3.0,
      clip_duration: 22.1,
      loop: false,
    },
  ],
  alignment_mode: 'demo',
  phrases: [
    {
      id: 0,
      text: 'Đêm lạnh rơi trên phố vắng ánh đèn mờ',
      start: 0.6,
      end: 3.1,
      energy: 0.38,
      is_drop: false,
      style: 'cinematic_fade_blur',
      hero_indices: [8],
      alignment: 'center',
      words: [
        { word: 'Đêm', start: 0.6, end: 0.85 },
        { word: 'lạnh', start: 0.85, end: 1.15 },
        { word: 'rơi', start: 1.15, end: 1.4 },
        { word: 'trên', start: 1.4, end: 1.65 },
        { word: 'phố', start: 1.65, end: 1.95 },
        { word: 'vắng', start: 1.95, end: 2.25 },
        { word: 'ánh', start: 2.25, end: 2.5 },
        { word: 'đèn', start: 2.5, end: 2.8 },
        { word: 'mờ', start: 2.8, end: 3.1 },
      ],
    },
    {
      id: 1,
      text: 'Gió cuốn đi từng ký ức không tên',
      start: 3.4,
      end: 5.9,
      energy: 0.48,
      is_drop: false,
      style: 'hero_keyword_mix',
      hero_indices: [4, 7],
      alignment: 'left',
      words: [
        { word: 'Gió', start: 3.4, end: 3.7 },
        { word: 'cuốn', start: 3.7, end: 4.0 },
        { word: 'đi', start: 4.0, end: 4.25 },
        { word: 'từng', start: 4.25, end: 4.55 },
        { word: 'ký', start: 4.55, end: 4.9 },
        { word: 'ức', start: 4.9, end: 5.2 },
        { word: 'không', start: 5.2, end: 5.55 },
        { word: 'tên', start: 5.55, end: 5.9 },
      ],
    },
    {
      id: 2,
      text: 'Chạm vào cơn mơ vỡ tan theo mưa',
      start: 6.2,
      end: 8.8,
      energy: 0.88,
      is_drop: true,
      style: 'glitch_impact',
      hero_indices: [5, 7],
      alignment: 'center',
      words: [
        { word: 'Chạm', start: 6.2, end: 6.5 },
        { word: 'vào', start: 6.5, end: 6.8 },
        { word: 'cơn', start: 6.8, end: 7.1 },
        { word: 'mơ', start: 7.1, end: 7.4 },
        { word: 'vỡ', start: 7.4, end: 7.75 },
        { word: 'tan', start: 7.75, end: 8.1 },
        { word: 'theo', start: 8.1, end: 8.45 },
        { word: 'mưa', start: 8.45, end: 8.8 },
      ],
    },
    {
      id: 3,
      text: 'Chỉ còn lại dư âm lạnh giữa đêm dài',
      start: 9.05,
      end: 11.6,
      energy: 0.82,
      is_drop: true,
      style: 'karaoke_glow',
      hero_indices: [5, 8],
      alignment: 'right',
      words: [
        { word: 'Chỉ', start: 9.05, end: 9.3 },
        { word: 'còn', start: 9.3, end: 9.55 },
        { word: 'lại', start: 9.55, end: 9.85 },
        { word: 'dư', start: 9.85, end: 10.1 },
        { word: 'âm', start: 10.1, end: 10.4 },
        { word: 'lạnh', start: 10.4, end: 10.75 },
        { word: 'giữa', start: 10.75, end: 11.05 },
        { word: 'đêm', start: 11.05, end: 11.3 },
        { word: 'dài', start: 11.3, end: 11.6 },
      ],
    },
  ],
};
