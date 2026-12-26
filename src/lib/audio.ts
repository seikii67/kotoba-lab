import type { Backend } from '../types';
import { getDeckSource } from './anki';

let mediaPlayer: HTMLAudioElement | null = null;
let mediaUrl: string | null = null;
/**
 * Bumped on every new playback and on every stop. Async media resolution
 * checks it after awaiting so a stale card's audio can never start.
 */
let playbackGeneration = 0;

function getMediaPlayer(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!mediaPlayer) mediaPlayer = new Audio();
  return mediaPlayer;
}

function stopSpeech(): void {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

function stopMedia(): void {
  if (!mediaPlayer) return;
  try {
    mediaPlayer.pause();
    mediaPlayer.currentTime = 0;
  } catch {
    // A player without a loaded source can reject currentTime; nothing to stop.
  }
}

/** Immediately cut any card audio: stop media playback, cancel speech, invalidate pending plays. */
export function stopWordAudio(): void {
  playbackGeneration += 1;
  stopSpeech();
  stopMedia();
}

function speakFallback(text: string | undefined, generation: number): void {
  if (generation !== playbackGeneration) return;
  if (!text || typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
  stopSpeech();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ja-JP';
  utterance.rate = 1.05;
  try {
    const voices = speechSynthesis.getVoices?.() ?? [];
    const japanese = voices.find((voice) => voice.lang?.toLowerCase().startsWith('ja'));
    if (japanese) utterance.voice = japanese;
  } catch {
    // Voice listing is optional; lang alone still selects a Japanese voice.
  }
  speechSynthesis.speak(utterance);
}

async function playMedia(url: string, generation: number): Promise<boolean> {
  if (generation !== playbackGeneration) return false;
  const player = getMediaPlayer();
  if (!player) return false;
  try {
    if (mediaUrl !== url) {
      player.src = url;
      mediaUrl = url;
    } else {
      player.currentTime = 0;
    }
    await player.play();
    if (generation !== playbackGeneration) {
      player.pause();
      player.currentTime = 0;
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Play a word's audio: first try the card's own media file from the active backend,
 * then fall back to browser speech synthesis for the reading. Any previous card's
 * audio is cut before the new one starts.
 */
export async function playWordAudio(
  backend: Backend,
  files: string[] | undefined,
  fallbackText?: string,
): Promise<void> {
  playbackGeneration += 1;
  const generation = playbackGeneration;
  stopSpeech();
  stopMedia();

  const filename = files?.[0];
  if (filename) {
    const source = getDeckSource(backend);
    let url: string | null = null;
    if (source.getMediaUrl) {
      try {
        url = await source.getMediaUrl(filename);
      } catch {
        url = null;
      }
    }
    if (generation !== playbackGeneration) return;
    if (url && (await playMedia(url, generation))) return;
  }

  speakFallback(fallbackText, generation);
}
