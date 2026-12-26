import type { Backend } from '../types';
import { getDeckSource } from './anki';

let mediaPlayer: HTMLAudioElement | null = null;
let mediaUrl: string | null = null;

function getMediaPlayer(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!mediaPlayer) mediaPlayer = new Audio();
  return mediaPlayer;
}

function stopSpeech(): void {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

function speakFallback(text: string | undefined): void {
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

async function playMedia(url: string): Promise<boolean> {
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
    return true;
  } catch {
    return false;
  }
}

/**
 * Play a word's audio: first try the card's own media file from the active backend,
 * then fall back to browser speech synthesis for the reading.
 */
export async function playWordAudio(
  backend: Backend,
  files: string[] | undefined,
  fallbackText?: string,
): Promise<void> {
  const filename = files?.[0];
  stopSpeech();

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
    if (url && (await playMedia(url))) return;
  }

  speakFallback(fallbackText);
}
