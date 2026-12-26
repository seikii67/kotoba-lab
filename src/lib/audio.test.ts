import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  mediaUrl: null as null | ((filename: string) => Promise<string | null>),
}));

vi.mock('./anki', () => ({
  getDeckSource: () => ({
    getMediaUrl: (filename: string) =>
      mocks.mediaUrl ? mocks.mediaUrl(filename) : Promise.resolve(null),
  }),
}));

class FakeAudio {
  src = '';
  currentTime = 0;
  paused = true;
  playCount = 0;
  pauseCount = 0;

  play(): Promise<void> {
    this.playCount += 1;
    this.paused = false;
    return Promise.resolve();
  }

  pause(): void {
    this.pauseCount += 1;
    this.paused = true;
  }
}

const created: FakeAudio[] = [];
const speech = {
  cancel: vi.fn(),
  speak: vi.fn(),
  getVoices: vi.fn(() => [{ lang: 'ja-JP' }]),
};

class FakeUtterance {
  lang = '';
  rate = 1;
  voice: unknown = null;

  constructor(public text: string) {}
}

beforeEach(() => {
  vi.resetModules();
  created.length = 0;
  speech.cancel.mockClear();
  speech.speak.mockClear();
  mocks.mediaUrl = null;
  vi.stubGlobal(
    'Audio',
    class extends FakeAudio {
      constructor() {
        super();
        created.push(this);
      }
    },
  );
  vi.stubGlobal('speechSynthesis', speech);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
});

describe('word audio playback', () => {
  it('cuts the previous card audio before the next one starts', async () => {
    const { playWordAudio } = await import('./audio');
    mocks.mediaUrl = async (filename) => `blob:${filename}`;
    await playWordAudio('anki', ['first.mp3'], 'いち');
    expect(created).toHaveLength(1);
    const player = created[0];
    expect(player.playCount).toBe(1);
    expect(player.src).toBe('blob:first.mp3');

    await playWordAudio('anki', ['second.mp3'], 'に');
    expect(player.pauseCount).toBeGreaterThanOrEqual(1);
    expect(player.currentTime).toBe(0);
    expect(player.playCount).toBe(2);
    expect(player.src).toBe('blob:second.mp3');
  });

  it('stops media and cancels speech when the card changes', async () => {
    const { playWordAudio, stopWordAudio } = await import('./audio');
    mocks.mediaUrl = async (filename) => `blob:${filename}`;
    await playWordAudio('anki', ['first.mp3'], 'いち');
    const player = created[0];
    const cancelsBefore = speech.cancel.mock.calls.length;

    stopWordAudio();
    expect(player.pauseCount).toBeGreaterThanOrEqual(1);
    expect(player.currentTime).toBe(0);
    expect(player.paused).toBe(true);
    expect(speech.cancel.mock.calls.length).toBeGreaterThan(cancelsBefore);
  });

  it('does not start stale audio that resolves after a stop', async () => {
    const { playWordAudio, stopWordAudio } = await import('./audio');
    let resolveUrl: (value: string | null) => void = () => {};
    mocks.mediaUrl = () =>
      new Promise<string | null>((resolve) => {
        resolveUrl = resolve;
      });
    const pending = playWordAudio('anki', ['late.mp3'], 'おそい');
    stopWordAudio();
    resolveUrl('blob:late.mp3');
    await pending;

    expect(created.every((player) => player.playCount === 0)).toBe(true);
    expect(speech.speak).not.toHaveBeenCalled();
  });

  it('falls back to speech and cancels it on stop', async () => {
    const { playWordAudio, stopWordAudio } = await import('./audio');
    mocks.mediaUrl = async () => null;
    await playWordAudio('anki', ['missing.mp3'], 'つぎ');
    expect(speech.speak).toHaveBeenCalledTimes(1);
    const cancelsBefore = speech.cancel.mock.calls.length;
    stopWordAudio();
    expect(speech.cancel.mock.calls.length).toBeGreaterThan(cancelsBefore);
  });
});
