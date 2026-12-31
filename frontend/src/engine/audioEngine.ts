/**
 * Client-Side Web Audio API Spatial Surround Mastering & Energy/Beat Analyzer.
 * Runs 100% in the browser (mobile & desktop) with zero backend required.
 */

export type SurroundPreset =
  | 'surround_cinema'
  | 'spatial_8d'
  | 'slowed_surround'
  | 'deep_bass_surround'
  | 'clean_studio';

export interface SceneCutSegment {
  index: number;
  start: number;
  end: number;
  isHighEnergy: boolean;
  videoIndex: number;
  clipOffset: number;
}

export interface AudioAnalysis {
  duration: number;
  energyCurve: number[]; // 10Hz normalized [0..1]
  highEnergyRegions: Array<{ start: number; end: number }>;
  sceneCuts: SceneCutSegment[];
}

export const SURROUND_PRESETS: Array<{
  key: SurroundPreset;
  name: string;
  desc: string;
  rate: number;
}> = [
  {
    key: 'surround_cinema',
    name: 'Âm thanh vòm 3D Điện ảnh',
    desc: 'Không gian vòm rộng, bass ấm, treble trong, nghe cực sâu',
    rate: 1.0,
  },
  {
    key: 'spatial_8d',
    name: 'Âm thanh vòm 8D xoay nhẹ',
    desc: 'Hiệu ứng xoay không gian 360° êm dịu kết hợp reverb lạnh',
    rate: 1.0,
  },
  {
    key: 'slowed_surround',
    name: 'Slowed + Vòm Sâu lắng (0.90x)',
    desc: 'Giảm tốc 0.90x trầm lắng kèm không gian vòm điện ảnh',
    rate: 0.9,
  },
  {
    key: 'deep_bass_surround',
    name: 'Deep Bass + Vòm Remix',
    desc: 'Đẩy dải trầm 65Hz chắc gọn, mở rộng stereo không bị rè',
    rate: 1.0,
  },
  {
    key: 'clean_studio',
    name: 'Clean Master Studio',
    desc: 'Cân bằng sạch sẽ, sáng giọng hát, giữ nguyên sắc thái gốc',
    rate: 1.0,
  },
];

/**
 * Procedurally synthesize a lush decorrelated stereo Hall/Cinema Impulse Response
 * for realistic Web Audio ConvolverNode surround reverb.
 */
function createSurroundImpulse(
  ctx: BaseAudioContext,
  durationSec: number,
  decay: number,
  preDelaySec = 0.025
): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = Math.floor(sr * durationSec);
  const preDelaySamples = Math.floor(sr * preDelaySec);
  const impulse = ctx.createBuffer(2, length, sr);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      if (i < preDelaySamples) {
        data[i] = 0;
        continue;
      }
      const t = (i - preDelaySamples) / Math.max(1, length - preDelaySamples);
      const env = Math.pow(1 - t, decay);
      // Decorrelated stereo noise with gentle low-pass damping for warm cold hall tail
      const white = Math.random() * 2 - 1;
      lp = lp * 0.62 + white * 0.38;
      // Early reflection sparkle
      const early = i < preDelaySamples + sr * 0.09 ? 1.35 : 1.0;
      data[i] = lp * env * early * (ch === 0 ? 1.0 : 0.96);
    }
  }
  return impulse;
}

/**
 * Analyze an AudioBuffer offline to compute a 10Hz energy curve,
 * high-energy (chorus/drop) zones, and fine-grained smooth scene cuts.
 */
export function analyzeAudioBuffer(
  buffer: AudioBuffer,
  playbackRate: number,
  videoCount: number,
  seed: number
): AudioAnalysis {
  const effectiveDuration = buffer.duration / playbackRate;
  const sr = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;

  const stepSec = 0.1;
  const numBins = Math.max(10, Math.ceil(effectiveDuration / stepSec));
  const rawRms: number[] = new Array(numBins).fill(0);

  for (let b = 0; b < numBins; b++) {
    const startSample = Math.floor(b * stepSec * playbackRate * sr);
    const endSample = Math.min(ch0.length, Math.floor((b + 1) * stepSec * playbackRate * sr));
    let sumSq = 0;
    const step = 4; // downsample 4x for instant mobile analysis
    let count = 0;
    for (let i = startSample; i < endSample; i += step) {
      const s = 0.5 * (ch0[i] + ch1[i]);
      sumSq += s * s;
      count++;
    }
    rawRms[b] = count > 0 ? Math.sqrt(sumSq / count) : 0;
  }

  // Smooth RMS curve
  const smooth: number[] = rawRms.map((_, i) => {
    let acc = 0;
    let n = 0;
    for (let k = -3; k <= 3; k++) {
      const idx = i + k;
      if (idx >= 0 && idx < rawRms.length) {
        acc += rawRms[idx];
        n++;
      }
    }
    return acc / Math.max(1, n);
  });

  const sorted = [...smooth].sort((a, b) => a - b);
  const p05 = sorted[Math.floor(sorted.length * 0.05)] ?? 0;
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 1;
  const denom = Math.max(p95 - p05, 1e-5);
  const energyCurve = smooth.map((v) => Math.max(0, Math.min(1, (v - p05) / denom)));

  // Detect high-energy chorus/drop regions
  const highEnergyRegions: Array<{ start: number; end: number }> = [];
  let inHigh = false;
  let highStart = 0;
  for (let i = 0; i < energyCurve.length; i++) {
    const t = i * stepSec;
    if (energyCurve[i] >= 0.65 && !inHigh) {
      inHigh = true;
      highStart = t;
    } else if (energyCurve[i] < 0.55 && inHigh) {
      inHigh = false;
      if (t - highStart >= 1.5) {
        highEnergyRegions.push({ start: highStart, end: t });
      }
    }
  }
  if (inHigh && effectiveDuration - highStart >= 1.5) {
    highEnergyRegions.push({ start: highStart, end: effectiveDuration });
  }

  // Build fine-grained scene cuts: shorter dynamic cuts (2.3-3.0s) in high energy,
  // calmer longer cuts (3.8-4.8s) in low energy, starting cleanly after the 3s Hook.
  const sceneCuts: SceneCutSegment[] = [];
  const safeVideoCount = Math.max(1, videoCount);
  let cursor = 0;
  let idx = 0;
  let lastVideo = -1;

  const pseudoRand = (n: number) => {
    const x = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  while (cursor < effectiveDuration - 0.4) {
    const bin = Math.min(energyCurve.length - 1, Math.floor(cursor / stepSec));
    const energy = energyCurve[bin] ?? 0.5;
    const isHigh = energy >= 0.62;

    // First segment aligns smoothly with the 3-second Hook
    let segLen =
      idx === 0
        ? Math.min(3.2, effectiveDuration)
        : isHigh
          ? 2.3 + pseudoRand(idx * 3.1) * 0.8
          : 3.8 + pseudoRand(idx * 5.7) * 1.1;

    if (cursor + segLen > effectiveDuration - 1.2) {
      segLen = effectiveDuration - cursor;
    }

    let vidIdx = Math.floor(pseudoRand(idx * 17.3 + 4.1) * safeVideoCount);
    if (vidIdx === lastVideo && safeVideoCount > 1) {
      vidIdx = (vidIdx + 1 + Math.floor(pseudoRand(idx * 9.2) * (safeVideoCount - 1))) % safeVideoCount;
    }
    lastVideo = vidIdx;

    sceneCuts.push({
      index: idx,
      start: cursor,
      end: Math.min(effectiveDuration, cursor + segLen),
      isHighEnergy: isHigh,
      videoIndex: vidIdx,
      clipOffset: pseudoRand(idx * 23.7) * 3.2, // varied clip entry point
    });

    cursor += segLen;
    idx++;
  }

  return {
    duration: effectiveDuration,
    energyCurve,
    highEnergyRegions,
    sceneCuts,
  };
}

/**
 * Generate a lush 18-second built-in atmospheric dark cold synth + beat demo AudioBuffer
 * so users on mobile can test Preview & Export immediately before uploading their own song.
 */
export function createBuiltInDemoBuffer(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const duration = 18;
  const length = sr * duration;
  const buffer = ctx.createBuffer(2, length, sr);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const beatInterval = 60 / 102; // 102 BPM chill cinematic

  for (let i = 0; i < length; i++) {
    const t = i / sr;
    // Chord progression: Am -> F -> C -> G (subtle emotional dark cold pad)
    const chordIdx = Math.floor(t / 4.5) % 4;
    const roots = [110.0, 87.31, 130.81, 98.0];
    const thirds = [130.81, 110.0, 164.81, 123.47];
    const fifths = [164.81, 130.81, 196.0, 146.83];

    const f1 = roots[chordIdx];
    const f2 = thirds[chordIdx];
    const f3 = fifths[chordIdx];

    const dropBoost = t >= 8.5 && t <= 15.0 ? 1.0 : 0.55;
    const fadeIn = Math.min(1, t / 1.2);
    const fadeOut = Math.min(1, (duration - t) / 1.5);
    const env = fadeIn * fadeOut;

    const padL =
      (0.18 * Math.sin(2 * Math.PI * f1 * t) +
        0.12 * Math.sin(2 * Math.PI * f2 * 2 * t + 0.3) +
        0.09 * Math.sin(2 * Math.PI * f3 * 2 * t)) *
      dropBoost;
    const padR =
      (0.18 * Math.sin(2 * Math.PI * (f1 * 1.003) * t + 0.4) +
        0.12 * Math.sin(2 * Math.PI * (f2 * 1.997) * t) +
        0.09 * Math.sin(2 * Math.PI * (f3 * 2.002) * t + 0.7)) *
      dropBoost;

    // Soft deep kick on every beat
    const beatPhase = t % beatInterval;
    let kick = 0;
    if (beatPhase < 0.22) {
      const freq = 115 * Math.exp(-beatPhase * 20) + 42;
      kick = Math.sin(2 * Math.PI * freq * beatPhase) * Math.exp(-beatPhase * 14) * (t >= 3.0 ? 0.52 * dropBoost : 0.22);
    }

    left[i] = Math.max(-0.92, Math.min(0.92, (padL + kick) * env));
    right[i] = Math.max(-0.92, Math.min(0.92, (padR + kick) * env));
  }

  return buffer;
}

/**
 * Real-time Spatial Surround Audio Player with live AnalyserNode & MediaStream export tap.
 */
export class SurroundAudioEngine {
  public ctx: AudioContext;
  public analyser: AnalyserNode;
  public streamDestination: MediaStreamAudioDestinationNode;

  private source: AudioBufferSourceNode | null = null;
  private pannerLfo: OscillatorNode | null = null;
  private startedAt = 0;
  private pauseOffset = 0;
  private playing = false;
  private currentRate = 1.0;

  constructor() {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.82;
    this.streamDestination = this.ctx.createMediaStreamDestination();
  }

  public async resume(): Promise<void> {
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  public getCurrentTime(duration: number): number {
    if (!this.playing) return this.pauseOffset;
    const elapsed = (this.ctx.currentTime - this.startedAt) + this.pauseOffset;
    return Math.max(0, Math.min(duration, elapsed));
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public stop(): void {
    if (this.source) {
      try {
        this.source.onended = null;
        this.source.stop();
        this.source.disconnect();
      } catch {
        // already stopped
      }
      this.source = null;
    }
    if (this.pannerLfo) {
      try {
        this.pannerLfo.stop();
        this.pannerLfo.disconnect();
      } catch {
        // ignore
      }
      this.pannerLfo = null;
    }
    this.playing = false;
  }

  public pause(duration: number): void {
    if (!this.playing) return;
    this.pauseOffset = this.getCurrentTime(duration);
    this.stop();
  }

  public seek(timeSec: number): void {
    this.pauseOffset = Math.max(0, timeSec);
  }

  public async play(
    buffer: AudioBuffer,
    preset: SurroundPreset,
    offsetSec = 0,
    onEnded?: () => void
  ): Promise<void> {
    await this.resume();
    this.stop();

    const presetInfo = SURROUND_PRESETS.find((p) => p.key === preset) ?? SURROUND_PRESETS[0];
    this.currentRate = presetInfo.rate;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = this.currentRate;

    // 1. 3-Band Cinema EQ
    const bassEQ = this.ctx.createBiquadFilter();
    bassEQ.type = 'lowshelf';
    bassEQ.frequency.value = preset === 'deep_bass_surround' ? 72 : 85;
    bassEQ.gain.value =
      preset === 'deep_bass_surround'
        ? 6.5
        : preset === 'surround_cinema' || preset === 'spatial_8d'
          ? 3.2
          : preset === 'slowed_surround'
            ? 2.8
            : 1.5;

    const mudCut = this.ctx.createBiquadFilter();
    mudCut.type = 'peaking';
    mudCut.frequency.value = 260;
    mudCut.Q.value = 1.2;
    mudCut.gain.value = preset === 'deep_bass_surround' ? -2.4 : -1.2;

    const airEQ = this.ctx.createBiquadFilter();
    airEQ.type = 'highshelf';
    airEQ.frequency.value = 9200;
    airEQ.gain.value = preset === 'slowed_surround' ? -1.5 : 2.6;

    // 2. Haas Stereo Widening (slight 14ms delay on R channel blended subtly for wide cinema stage)
    const splitter = this.ctx.createChannelSplitter(2);
    const merger = this.ctx.createChannelMerger(2);
    const haasDelay = this.ctx.createDelay(0.05);
    haasDelay.delayTime.value = preset === 'clean_studio' ? 0.0 : 0.013;

    // 3. Lush Stereo Convolver Surround Reverb
    const convolver = this.ctx.createConvolver();
    const reverbDur = preset === 'slowed_surround' ? 2.9 : preset === 'spatial_8d' ? 2.6 : 2.1;
    convolver.buffer = createSurroundImpulse(this.ctx, reverbDur, 2.5, 0.022);

    const dryGain = this.ctx.createGain();
    const wetGain = this.ctx.createGain();

    if (preset === 'clean_studio') {
      dryGain.gain.value = 0.94;
      wetGain.gain.value = 0.08;
    } else if (preset === 'slowed_surround') {
      dryGain.gain.value = 0.72;
      wetGain.gain.value = 0.48;
    } else if (preset === 'spatial_8d') {
      dryGain.gain.value = 0.75;
      wetGain.gain.value = 0.42;
    } else if (preset === 'deep_bass_surround') {
      dryGain.gain.value = 0.82;
      wetGain.gain.value = 0.28;
    } else {
      // surround_cinema
      dryGain.gain.value = 0.78;
      wetGain.gain.value = 0.36;
    }

    // 4. Optional Gentle 8D Spatial Panner
    const panner = this.ctx.createStereoPanner();
    if (preset === 'spatial_8d') {
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14; // Smooth 7-second gentle 360° orbit
      lfoGain.gain.value = 0.65;
      lfo.connect(lfoGain);
      lfoGain.connect(panner.pan);
      lfo.start();
      this.pannerLfo = lfo;
    } else {
      panner.pan.value = 0;
    }

    // 5. Master Limiter / Compressor
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 12;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.12;

    const masterGain = this.ctx.createGain();
    masterGain.gain.value = 1.05;

    // Wire graph
    src.connect(bassEQ);
    bassEQ.connect(mudCut);
    mudCut.connect(airEQ);

    // Dry wide path
    airEQ.connect(splitter);
    splitter.connect(merger, 0, 0);
    splitter.connect(haasDelay, 1);
    haasDelay.connect(merger, 0, 1);
    merger.connect(dryGain);

    // Wet surround path
    airEQ.connect(convolver);
    convolver.connect(wetGain);

    dryGain.connect(panner);
    wetGain.connect(panner);
    panner.connect(compressor);
    compressor.connect(masterGain);

    // Output to speakers, visualizer analyser, AND MediaRecorder stream tap
    masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    masterGain.connect(this.streamDestination);

    const bufferStart = Math.max(0, Math.min(buffer.duration - 0.05, offsetSec * this.currentRate));
    src.start(0, bufferStart);
    this.source = src;
    this.startedAt = this.ctx.currentTime;
    this.pauseOffset = offsetSec;
    this.playing = true;

    src.onended = () => {
      if (this.source === src) {
        this.playing = false;
        this.pauseOffset = 0;
        onEnded?.();
      }
    };
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): void {
    this.analyser.getByteFrequencyData(target);
  }
}
