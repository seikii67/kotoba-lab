import type { Difficulty, SoundProfileId } from '../types';

export type SoundCue = 'key' | 'wrong' | 'correct';

interface ToneEvent {
  type?: 'tone';
  frequency: number;
  endFrequency?: number;
  /** Seconds from the start of the cue. */
  delay: number;
  duration: number;
  wave: OscillatorType;
  gain: number;
}

interface NoiseEvent {
  type: 'noise';
  /** Seconds from the start of the cue. */
  delay: number;
  duration: number;
  gain: number;
  filter: BiquadFilterType;
  frequency: number;
  endFrequency?: number;
  q?: number;
}

type SoundEvent = ToneEvent | NoiseEvent;

interface KeyNotes {
  frequencies: number[];
  wave: OscillatorType;
  duration: number;
  gain: number;
}

export interface SoundProfile {
  label: string;
  /** Short description shown in settings. */
  description: string;
  key: SoundEvent[];
  wrong: SoundEvent[];
  correct: SoundEvent[];
  /** Melodic profiles step through a scale on each keypress instead of one fixed tick. */
  keyNotes?: KeyNotes;
}

function tone(
  frequency: number,
  duration: number,
  wave: OscillatorType,
  gain: number,
  delay = 0,
  endFrequency?: number,
): ToneEvent {
  return {
    frequency,
    duration,
    wave,
    gain,
    delay,
    ...(endFrequency !== undefined ? { endFrequency } : {}),
  };
}

function noise(
  filter: BiquadFilterType,
  frequency: number,
  duration: number,
  gain: number,
  delay = 0,
  q = 0.8,
  endFrequency?: number,
): NoiseEvent {
  return {
    type: 'noise',
    filter,
    frequency,
    duration,
    gain,
    delay,
    q,
    ...(endFrequency !== undefined ? { endFrequency } : {}),
  };
}

const PENTATONIC = [587.33, 659.25, 783.99, 880, 1046.5];
const WHOLE_TONE = [587.33, 659.25, 739.99, 830.61, 932.33, 1046.5];

const SELECTABLE_PROFILES: Record<Exclude<SoundProfileId, 'auto'>, SoundProfile> = {
  click: {
    label: 'Click',
    description: 'crisp high-filtered ticks with a short ringing confirm',
    key: [noise('bandpass', 2800, 0.02, 0.18, 0, 1.4), tone(1700, 0.018, 'triangle', 0.04)],
    wrong: [tone(170, 0.16, 'triangle', 0.1, 0, 95), noise('lowpass', 700, 0.06, 0.12)],
    correct: [
      noise('highpass', 3200, 0.015, 0.1),
      tone(1174.66, 0.09, 'sine', 0.06, 0.01),
      tone(1567.98, 0.14, 'sine', 0.07, 0.08),
    ],
  },
  thock: {
    label: 'Thock (Creams)',
    description: 'deep damped keyswitch thock with a soft low lift on correct',
    key: [noise('lowpass', 520, 0.045, 0.22, 0, 0.9), tone(190, 0.055, 'sine', 0.12, 0, 120)],
    wrong: [tone(150, 0.17, 'sine', 0.13, 0, 85), noise('lowpass', 380, 0.08, 0.16)],
    correct: [
      tone(220, 0.07, 'sine', 0.11, 0, 180),
      noise('lowpass', 600, 0.05, 0.16),
      tone(330, 0.11, 'sine', 0.09, 0.08, 260),
    ],
  },
  typewriter: {
    label: 'Typewriter',
    description: 'snappy mechanical strike with a typebar return',
    key: [noise('highpass', 4200, 0.012, 0.2, 0, 0.9), tone(2100, 0.022, 'square', 0.025, 0, 1900)],
    wrong: [noise('lowpass', 300, 0.09, 0.2, 0, 0.8), tone(130, 0.12, 'square', 0.05, 0, 90)],
    correct: [
      noise('highpass', 4600, 0.01, 0.16),
      tone(2350, 0.02, 'triangle', 0.05, 0.02),
      noise('highpass', 3600, 0.012, 0.16, 0.11),
      tone(2793.83, 0.07, 'triangle', 0.06, 0.12),
    ],
  },
  pop: {
    label: 'Pop',
    description: 'rounded bubble pop with an upward three-pop confirm',
    key: [tone(520, 0.045, 'sine', 0.11, 0, 360)],
    wrong: [tone(260, 0.12, 'sine', 0.12, 0, 130), noise('lowpass', 800, 0.03, 0.08)],
    correct: [
      tone(480, 0.06, 'sine', 0.1, 0, 620),
      tone(720, 0.07, 'sine', 0.1, 0.07, 880),
      tone(960, 0.11, 'sine', 0.09, 0.15, 1180),
    ],
  },
  beep: {
    label: 'Beep',
    description: 'clean square-wave key beep with a two-tone accept',
    key: [tone(1040, 0.04, 'square', 0.035)],
    wrong: [tone(220, 0.12, 'square', 0.06, 0, 180), tone(196, 0.12, 'square', 0.045, 0.13)],
    correct: [tone(880, 0.08, 'square', 0.05), tone(1318.51, 0.14, 'square', 0.05, 0.09)],
  },
  osu: {
    label: 'Osu',
    description: 'bright circle-click blip and pitched fall on misses',
    key: [tone(660, 0.03, 'sine', 0.09, 0, 990), noise('highpass', 5000, 0.008, 0.05)],
    wrong: [tone(420, 0.14, 'square', 0.055, 0, 190), tone(310, 0.12, 'triangle', 0.06, 0.02, 140)],
    correct: [
      tone(880, 0.06, 'sine', 0.09),
      tone(1108.73, 0.06, 'sine', 0.09, 0.055),
      tone(1318.51, 0.12, 'sine', 0.09, 0.11),
      noise('highpass', 6000, 0.012, 0.05),
    ],
  },
  hitmarker: {
    label: 'Hitmarker',
    description: 'tight metallic tick with a double-hit confirm',
    key: [noise('bandpass', 3200, 0.014, 0.2, 0, 1.5), tone(2400, 0.02, 'triangle', 0.045)],
    wrong: [noise('lowpass', 420, 0.07, 0.2), tone(170, 0.14, 'sawtooth', 0.05, 0, 100)],
    correct: [
      noise('bandpass', 2800, 0.014, 0.18, 0, 1.2),
      tone(1760, 0.05, 'triangle', 0.07, 0.005),
      noise('bandpass', 3600, 0.014, 0.16, 0.075, 1.2),
      tone(2349.32, 0.1, 'triangle', 0.07, 0.08),
    ],
  },
  sine: {
    label: 'Sine',
    description: 'round, low-key sine tones',
    key: [tone(620, 0.055, 'sine', 0.06)],
    wrong: [tone(196, 0.18, 'sine', 0.09, 0, 130), tone(147, 0.16, 'triangle', 0.045, 0.03, 98)],
    correct: [tone(523.25, 0.16, 'sine', 0.075), tone(659.25, 0.2, 'sine', 0.075, 0.085)],
  },
  triangle: {
    label: 'Triangle',
    description: 'hollow triangle blips with a three-note rise',
    key: [tone(880, 0.05, 'triangle', 0.06)],
    wrong: [tone(220, 0.18, 'triangle', 0.09, 0, 150), tone(165, 0.14, 'sine', 0.05, 0.02)],
    correct: [
      tone(659.25, 0.12, 'triangle', 0.075),
      tone(880, 0.12, 'triangle', 0.075, 0.09),
      tone(1108.73, 0.16, 'triangle', 0.065, 0.18),
    ],
  },
  square: {
    label: 'Square',
    description: 'tight, sharp square blips with a chiptune accept',
    key: [tone(1180, 0.035, 'square', 0.03)],
    wrong: [tone(150, 0.13, 'sawtooth', 0.07, 0, 92), tone(110, 0.12, 'square', 0.045, 0.075, 78)],
    correct: [
      tone(783.99, 0.07, 'triangle', 0.075),
      tone(1046.5, 0.07, 'triangle', 0.075, 0.065),
      tone(1318.51, 0.12, 'square', 0.035, 0.13),
    ],
  },
  sawtooth: {
    label: 'Sawtooth',
    description: 'buzzy saw plucks with a short three-step chord',
    key: [tone(740, 0.04, 'sawtooth', 0.035)],
    wrong: [tone(185, 0.15, 'sawtooth', 0.075, 0, 110), tone(140, 0.13, 'square', 0.04, 0.05, 90)],
    correct: [
      tone(440, 0.09, 'sawtooth', 0.055),
      tone(554.37, 0.09, 'sawtooth', 0.055, 0.075),
      tone(659.25, 0.16, 'sawtooth', 0.05, 0.15),
    ],
  },
  pentatonic: {
    label: 'Pentatonic',
    description: 'each key steps up a five-note pentatonic scale; correct runs the scale',
    key: [tone(PENTATONIC[0], 0.075, 'triangle', 0.075)],
    keyNotes: { frequencies: PENTATONIC, wave: 'triangle', duration: 0.075, gain: 0.075 },
    wrong: [tone(466.16, 0.14, 'sine', 0.08, 0, 392), tone(415.3, 0.16, 'sine', 0.07, 0.06, 349.23)],
    correct: [
      tone(587.33, 0.1, 'triangle', 0.065),
      tone(659.25, 0.1, 'triangle', 0.065, 0.075),
      tone(783.99, 0.1, 'triangle', 0.065, 0.15),
      tone(880, 0.1, 'triangle', 0.065, 0.225),
      tone(1046.5, 0.18, 'triangle', 0.07, 0.3),
    ],
  },
  'whole-tone': {
    label: 'Whole Tone',
    description: 'each key steps through whole-tone notes; correct climbs six steps',
    key: [tone(WHOLE_TONE[0], 0.07, 'sine', 0.075)],
    keyNotes: { frequencies: WHOLE_TONE, wave: 'sine', duration: 0.07, gain: 0.075 },
    wrong: [tone(622.25, 0.16, 'sine', 0.08, 0, 440), tone(466.16, 0.16, 'triangle', 0.06, 0.04, 415.3)],
    correct: [
      tone(587.33, 0.09, 'sine', 0.07),
      tone(659.25, 0.09, 'sine', 0.07, 0.07),
      tone(739.99, 0.09, 'sine', 0.07, 0.14),
      tone(830.61, 0.09, 'sine', 0.07, 0.21),
      tone(932.33, 0.09, 'sine', 0.07, 0.28),
      tone(1046.5, 0.18, 'sine', 0.075, 0.35),
    ],
  },
};

/** Difficulty-linked profiles used when the picker is set to Auto. */
export const AUTO_PROFILES: Record<Difficulty, SoundProfile> = {
  normal: {
    label: 'Soft',
    description: 'round, low-key sine tones',
    key: [tone(620, 0.055, 'sine', 0.06)],
    wrong: [tone(196, 0.18, 'sine', 0.09, 0, 130), tone(147, 0.16, 'triangle', 0.045, 0.03, 98)],
    correct: [tone(523.25, 0.16, 'sine', 0.075), tone(659.25, 0.2, 'sine', 0.075, 0.085)],
  },
  expert: {
    label: 'Digital',
    description: 'tight, sharp triangle and square blips',
    key: [tone(1180, 0.035, 'square', 0.03)],
    wrong: [tone(150, 0.13, 'sawtooth', 0.07, 0, 92), tone(110, 0.12, 'square', 0.045, 0.075, 78)],
    correct: [
      tone(783.99, 0.07, 'triangle', 0.075),
      tone(1046.5, 0.07, 'triangle', 0.075, 0.065),
      tone(1318.51, 0.12, 'square', 0.035, 0.13),
    ],
  },
  master: {
    label: 'Chime',
    description: 'bright bell-like chimes with a low strike on misses',
    key: [tone(1760, 0.032, 'triangle', 0.045)],
    wrong: [tone(146.83, 0.2, 'triangle', 0.1, 0, 98), tone(233.08, 0.18, 'square', 0.04, 0.025, 155.56)],
    correct: [
      tone(1046.5, 0.16, 'sine', 0.075),
      tone(1318.51, 0.16, 'sine', 0.065, 0.07),
      tone(1567.98, 0.2, 'triangle', 0.06, 0.14),
      tone(2093, 0.28, 'sine', 0.045, 0.21),
    ],
  },
};

export const SOUND_PROFILE_GROUPS: {
  label: string;
  profiles: { id: Exclude<SoundProfileId, 'auto'>; label: string }[];
}[] = [
  { label: 'Click', profiles: [{ id: 'click', label: 'Click' }] },
  {
    label: 'Keyboards',
    profiles: [
      { id: 'thock', label: 'Thock (Creams)' },
      { id: 'typewriter', label: 'Typewriter' },
      { id: 'pop', label: 'Pop' },
    ],
  },
  {
    label: 'Game',
    profiles: [
      { id: 'beep', label: 'Beep' },
      { id: 'osu', label: 'Osu' },
      { id: 'hitmarker', label: 'Hitmarker' },
    ],
  },
  {
    label: 'Tones',
    profiles: [
      { id: 'sine', label: 'Sine' },
      { id: 'triangle', label: 'Triangle' },
      { id: 'square', label: 'Square' },
      { id: 'sawtooth', label: 'Sawtooth' },
    ],
  },
  {
    label: 'Melodic',
    profiles: [
      { id: 'pentatonic', label: 'Pentatonic' },
      { id: 'whole-tone', label: 'Whole Tone' },
    ],
  },
];

const PROFILE_IDS = new Set<string>([
  'auto',
  ...SOUND_PROFILE_GROUPS.flatMap((group) => group.profiles.map((profile) => profile.id)),
]);

export function isSoundProfileId(value: unknown): value is SoundProfileId {
  return typeof value === 'string' && PROFILE_IDS.has(value);
}

export function resolveSoundProfile(id: SoundProfileId | undefined, difficulty: Difficulty): SoundProfile {
  if (!id || id === 'auto') return AUTO_PROFILES[difficulty];
  return SELECTABLE_PROFILES[id];
}

type AudioContextCtor = typeof AudioContext;

let context: AudioContext | null = null;
let keyStep = 0;
let noiseBuffer: AudioBuffer | null = null;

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

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const frames = Math.max(1, Math.floor(ctx.sampleRate * 1));
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < frames; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function scheduleTone(ctx: AudioContext, spec: ToneEvent, origin: number): void {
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

function scheduleNoise(ctx: AudioContext, spec: NoiseEvent, origin: number): void {
  const start = origin + spec.delay;
  const end = start + spec.duration;
  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = spec.filter;
  filter.frequency.setValueAtTime(spec.frequency, start);
  if (spec.endFrequency && spec.endFrequency !== spec.frequency) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, spec.endFrequency), end);
  }
  if (spec.q !== undefined) filter.Q.value = spec.q;
  const gain = ctx.createGain();
  const attack = Math.min(0.004, spec.duration * 0.25);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, spec.gain), start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start, 0, Math.min(spec.duration + 0.02, 1));
  source.stop(end + 0.02);
}

const MAX_VELOCITY_PITCH = 0.07;
const MAX_VELOCITY_TEMPO = 0.1;

/** Shape the correct cue by pace: faster than your rolling average lifts pitch and tightens the tail. */
function shapeByVelocity(events: SoundEvent[], velocity: number): SoundEvent[] {
  if (!velocity) return events;
  const clamped = Math.max(-1, Math.min(1, velocity));
  const pitch = 1 + clamped * MAX_VELOCITY_PITCH;
  const tempo = 1 - clamped * MAX_VELOCITY_TEMPO;
  return events.map((event) => {
    const shaped = {
      ...event,
      frequency: event.frequency * pitch,
      delay: event.delay * tempo,
      duration: event.duration * tempo,
      ...(event.endFrequency !== undefined ? { endFrequency: event.endFrequency * pitch } : {}),
    };
    return shaped;
  });
}

function playProfile(profile: SoundProfile, cue: SoundCue, ctx: AudioContext, velocity = 0): void {
  const origin = ctx.currentTime + 0.005;
  if (cue === 'key' && profile.keyNotes) {
    const notes = profile.keyNotes;
    const frequency = notes.frequencies[keyStep % notes.frequencies.length];
    keyStep += 1;
    scheduleTone(
      ctx,
      { frequency, delay: 0, duration: notes.duration, wave: notes.wave, gain: notes.gain },
      origin,
    );
    return;
  }
  const events = cue === 'key' ? profile.key : profile[cue];
  const shaped = cue === 'correct' ? shapeByVelocity(events, velocity) : events;
  for (const event of shaped) {
    if (event.type === 'noise') scheduleNoise(ctx, event, origin);
    else scheduleTone(ctx, event, origin);
  }
}

function play(profileId: SoundProfileId, difficulty: Difficulty, cue: SoundCue, velocity = 0): void {
  const ctx = getContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    playProfile(resolveSoundProfile(profileId, difficulty), cue, ctx, velocity);
  } catch {
    // Audio is a nicety; typing must keep working if the device rejects playback.
  }
}

/**
 * Play a synthesized typing cue. Silently no-ops when disabled or Web Audio is unavailable.
 * `velocity` is -1..1: positive for an answer faster than the rolling average, negative for slower.
 */
export function playSoundCue(
  profileId: SoundProfileId | undefined,
  difficulty: Difficulty,
  cue: SoundCue,
  enabled: boolean,
  velocity = 0,
): void {
  if (!enabled) return;
  play(profileId ?? 'auto', difficulty, cue, velocity);
}

/** Audition the key cue for the picker, even when typing sounds are switched off. */
export function previewSoundProfile(profileId: SoundProfileId, difficulty: Difficulty): void {
  play(profileId, difficulty, 'key');
}
