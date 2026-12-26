export type ScreenId = 'setup' | 'typing' | 'rating' | 'confirm' | 'summary' | 'mistakes';

export interface ShortcutRow {
  keys: string;
  label: string;
}

/** Single source for the F1 cheat sheet; keep in lockstep with the key handlers. */
export const SCREEN_SHORTCUTS: Record<ScreenId, ShortcutRow[]> = {
  setup: [
    { keys: 'Ctrl + Enter', label: 'Start with current settings' },
    { keys: '1 – 9', label: 'Launch saved preset by position' },
    { keys: 'F1', label: 'This cheat sheet' },
    { keys: 'Ctrl + K', label: 'Command palette' },
  ],
  typing: [
    { keys: 'Enter / Tab / Space', label: 'Flip the card and reveal the answer' },
    { keys: 'Alt + T', label: 'Mark this attempt as a typo' },
    { keys: 'Alt + P', label: 'Play card audio' },
    { keys: 'Alt + Shift + P', label: 'Stop audio' },
    { keys: 'Alt + M', label: 'Mute / unmute typing cues' },
    { keys: 'Ctrl + Z', label: 'Undo the result / bring back the last card' },
    { keys: 'Esc', label: 'Exit the session (asks first)' },
    { keys: 'P', label: 'Play audio on the result card' },
    { keys: 'Enter', label: 'Continue from the result card' },
  ],
  rating: [
    { keys: '1 – 4 / arrows', label: 'Again / Hard / Good / Easy' },
    { keys: 'Space', label: 'Accept the suggested grade and advance' },

    { keys: 'Enter', label: 'Grade Good and advance' },
    { keys: 'T', label: 'Reclassify this card as a typo (suggests Good)' },
    { keys: 'Ctrl + Z', label: 'Undo the last grade' },
    { keys: 'Esc', label: 'Exit (discards unsent ratings, asks first)' },
  ],
  confirm: [
    { keys: 'Ctrl + Enter', label: 'Send ratings to Anki' },
    { keys: 'Alt + Enter', label: 'Finish without sending' },
    { keys: 'Ctrl + Z', label: 'Reopen the last card to re-rate' },
    { keys: 'Esc', label: 'Exit (discards unsent ratings, asks first)' },
  ],
  summary: [
    { keys: 'Enter', label: 'Repeat this session' },
    { keys: 'M', label: 'Open mistake book' },
    { keys: 'F1', label: 'This cheat sheet' },
  ],
  mistakes: [
    { keys: '/', label: 'Focus search' },
    { keys: 'J / K', label: 'Next / previous row' },
    { keys: 'G / A', label: 'Mark Good / Again and advance' },
    { keys: 'P', label: 'Play audio for the active row' },
    { keys: 'Ctrl + Enter', label: 'Send selected ratings' },
    { keys: 'Esc', label: 'Close rating panel, clear search, or leave the field' },
  ],
};
