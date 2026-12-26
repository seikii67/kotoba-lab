import type { Difficulty } from '../types';

export type SoundCue = 'key' | 'wrong' | 'correct';

interface ToneSpec {
  frequency: number;
  endFrequency?: number;
  /** Seconds from the start of the cue. */
  delay: number;
  duration: number;
  wave: OscillatorType;
  gain: number;
}

export interface DifficultySoundProfile {
  label: string;
  /** Short description shown in settings. */
  description: string;
  key: ToneSpec;
  wrong: ToneSpec[];
  correct: ToneSpec[];
}

/**
 * One synthesized sound profile per difficulty:
 * normal = soft round sine, expert = sharper digital triangle/square,
 * master = bright high chime.
 */
export const SOUND_PROFILES: Record<Difficulty, DifficultySoundProfile> = {
  normal: {
    label: 'Soft',
    description: 'round, low-key sine tones',
    key: { frequency: 620, delay: 0, duration: 0.055, wave: 'sine', gain: 0.06 },
    wrong: [
      { frequency: 196, endFrequency: 130, delay: 0, duration: 0.18, wave: 'sine', gain: 0.09 },
      { frequency: 147, endFrequency: 98, delay: 0.03, duration: 0.16, wave: 'triangle', gain: 0.045 },
    ],
    correct: [
      { frequency: 523.25, delay: 0, duration: 0.16, wave: 'sine', gain: 0.075 },
      { frequency: 659.25, delay: 0.085, duration: 0.2, wave: 'sine', gain: 0.075 },
    ],
  },
  expert: {
    label: 'Digital',
    description: 'tight, sharp triangle and square blips',
    key: { frequency: 1180, delay: 0, duration: 0.035, wave: 'square', gain: 0.03 },
    wrong: [
      { frequency: 150, endFrequency: 92, delay: 0, duration: 0.13, wave: 'sawtooth', gain: 0.07 },
      { frequency: 110, endFrequency: 78, delay: 0.075, duration: 0.12, wave: 'square', gain: 0.045 },
    ],
    correct: [
      { frequency: 783.99, delay: 0, duration: 0.07, wave: 'triangle', gain: 0.075 },
      { frequency: 1046.5, delay: 0.065, duration: 0.07, wave: 'triangle', gain: 0.075 },
      { frequency: 1318.51, delay: 0.13, duration: 0.12, wave: 'square', gain: 0.035 },
    ],
  },
  master: {
    label: 'Chime',
    description: 'bright bell-like chimes with a low strike on misses',
    key: { frequency: 1760, delay: 0, duration: 0.032, wave: 'triangle', gain: 0.045 },
    wrong: [
      { frequency: 146.83, endFrequency: 98, delay: 0, duration: 0.2, wave: 'triangle', gain: 0.1 },
      { frequency: 233.08, endFrequency: 155.56, delay: 0.025, duration: 0.18, wave: 'square', gain: 0.04 },
    ],
    correct: [
      { frequency: 1046.5, delay: 0, duration: 0.16, wave: 'sine', gain: 0.075 },
      { frequency: 1318.51, delay: 0.07, duration: 0.16, wave: 'sine', gain: 0.065 },
      { frequency: 1567.98, delay: 0.14, duration: 0.2, wave: 'triangle', gain: 0.06 },
      { frequency: 2093, delay: 0.21, duration: 0.28, wave: 'sine', gain: 0.045 },
    ],
  },
};

type AudioContextCtor = typeof AudioContext;

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (context) return context;
  const ctor: AudioContextCtor | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!ctor) return null;
  try {
    context = new ctor();
  } catch {
    context = null;
  }
  return context;
}

function scheduleTone(ctx: AudioContext, spec: ToneSpec, origin: number): void {
  const start = origin + spec.delay;
  const end = start + spec.duration;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = spec.wave;
  oscillator.frequency.setValueAtTime(spec.frequency, start);
  if (spec.endFrequency && spec.endFrequency !== spec.frequency) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, spec.endFrequency), end);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, spec.gain), start + Math.min(0.012, spec.duration * 0.3));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(end + 0.02);
}

function playProfile(ctx: AudioContext, difficulty: Difficulty, cue: SoundCue): void {
  const profile = SOUND_PROFILES[difficulty];
  const tones = cue === 'key' ? [profile.key] : profile[cue];
  const origin = ctx.currentTime + 0.005;
  for (const tone of tones) scheduleTone(ctx, tone, origin);
}

/** Play a synthesized typing cue. Silently no-ops when disabled or Web Audio is unavailable. */
export function playSoundCue(difficulty: Difficulty, cue: SoundCue, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    playProfile(ctx, difficulty, cue);
  } catch {
    // Audio is a nicety; typing must keep working if the device rejects playback.
  }
}
