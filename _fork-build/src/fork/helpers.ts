import type { SessionConfig, SessionSummaryData } from '../types';

export type AppTab = 'type' | 'anki' | 'mistakes' | 'progress' | 'config';
export type AppView = AppTab | 'summary';

export interface ViewHandle {
  destroy?: () => void;
}

export interface AppContext {
  /** Navigate to one of the main tabs. */
  go(view: AppTab): void;
  /** Called when a typing test ends (Ctrl+Enter) with its stats and the config used. */
  finishSession(summary: SessionSummaryData, config: SessionConfig): void;
}

export function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export type IconName =
  | 'arrowRight'
  | 'bookOpen'
  | 'loader'
  | 'refresh'
  | 'sliders'
  | 'keyboard'
  | 'layers'
  | 'archive'
  | 'check'
  | 'chevronDown'
  | 'externalLink'
  | 'play'
  | 'search'
  | 'send'
  | 'rotateCcw'
  | 'volume'
  | 'volumeOff'
  | 'x'
  | 'info';

const ICON_PATHS: Record<IconName, string> = {
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  bookOpen:
    '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  refresh:
    '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  sliders:
    '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" y1="18" x2="16" y2="22"/>',
  keyboard:
    '<rect x="1.5" y="5" width="21" height="14" rx="2.5"/><line x1="5.5" y1="9" x2="5.5" y2="9"/><line x1="9" y1="9" x2="9" y2="9"/><line x1="12.5" y1="9" x2="12.5" y2="9"/><line x1="16" y1="9" x2="16" y2="9"/><line x1="19" y1="9" x2="19" y2="9"/><line x1="5.5" y1="12.5" x2="5.5" y2="12.5"/><line x1="9" y1="12.5" x2="9" y2="12.5"/><line x1="12.5" y1="12.5" x2="12.5" y2="12.5"/><line x1="16" y1="12.5" x2="16" y2="12.5"/><line x1="19" y1="12.5" x2="19" y2="12.5"/><line x1="7.5" y1="15.8" x2="16.5" y2="15.8"/>',
  layers:
    '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  archive:
    '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  externalLink:
    '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  rotateCcw:
    '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  volume:
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  volumeOff:
    '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
};

export function icon(name: IconName, size = 16, extraClass = ''): string {
  return `<svg class="kl-icon${extraClass ? ` ${extraClass}` : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
}

export function spinner(size = 14): string {
  return icon('loader', size, 'animate-spin');
}

let helpTipSeq = 0;

/**
 * Small info trigger whose help text appears on hover, keyboard focus, or tap.
 * The description stays in the DOM for assistive tech via aria-describedby.
 */
export function helpTip(label: string, text: string, extraClass = '', descriptionId = ''): string {
  const id = descriptionId || `kl-help-desc-${++helpTipSeq}`;
  return `<span class="kl-help${extraClass ? ` ${extraClass}` : ''}">
    <button type="button" class="kl-help-btn" data-help-trigger data-help-text="${esc(text)}" aria-label="${esc(`Help: ${label}`)}" aria-describedby="${esc(id)}">${icon('info', 14)}</button>
    <span class="kl-sr-only" id="${esc(id)}">${esc(text)}</span>
  </span>`;
}

/** Attach the shared hover/focus/tap tooltip used by helpTip() triggers. */
export function initHelpTips(): void {
  if (document.getElementById('kl-help-tip')) return;
  const tip = document.createElement('div');
  tip.id = 'kl-help-tip';
  tip.className = 'kl-help-tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.appendChild(tip);

  let active: HTMLElement | null = null;
  let pinned: HTMLElement | null = null;

  function triggerFromEvent(event: Event): HTMLElement | null {
    const target = event.target;
    return target instanceof Element ? target.closest<HTMLElement>('[data-help-trigger]') : null;
  }

  function position(trigger: HTMLElement): void {
    const rect = trigger.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const gap = 8;
    const maxLeft = Math.max(gap, window.innerWidth - tipRect.width - gap);
    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.min(Math.max(gap, left), maxLeft);
    let top = rect.bottom + gap;
    if (top + tipRect.height > window.innerHeight - gap) {
      const above = rect.top - tipRect.height - gap;
      top = above >= gap ? above : Math.max(gap, window.innerHeight - tipRect.height - gap);
    }
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function show(trigger: HTMLElement, pin: boolean): void {
    const text = trigger.dataset.helpText || '';
    if (!text) return;
    if (active && active !== trigger) active.classList.remove('is-open');
    active = trigger;
    if (pin) pinned = trigger;
    tip.textContent = text;
    tip.hidden = false;
    position(trigger);
    trigger.classList.toggle('is-open', pinned === trigger);
  }

  function hide(): void {
    if (active) active.classList.remove('is-open');
    active = null;
    pinned = null;
    tip.hidden = true;
    tip.textContent = '';
  }

  document.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const trigger = triggerFromEvent(event);
    if (!trigger || pinned) return;
    if (active !== trigger) show(trigger, false);
  });

  document.addEventListener('pointerout', (event) => {
    if (event.pointerType === 'touch') return;
    const trigger = triggerFromEvent(event);
    if (!trigger || trigger !== active || pinned === trigger) return;
    const next = event.relatedTarget;
    if (next instanceof Node && trigger.contains(next)) return;
    hide();
  });

  document.addEventListener('focusin', (event) => {
    const trigger = triggerFromEvent(event);
    if (!trigger) return;
    if (pinned && pinned !== trigger) pinned = null;
    show(trigger, pinned === trigger);
  });

  document.addEventListener('focusout', (event) => {
    const trigger = triggerFromEvent(event);
    if (!trigger || trigger !== active || pinned === trigger) return;
    const next = event.relatedTarget;
    if (next instanceof Node && trigger.contains(next)) return;
    hide();
  });

  document.addEventListener('click', (event) => {
    const trigger = triggerFromEvent(event);
    if (!trigger) return;
    if (pinned === trigger) hide();
    else show(trigger, true);
  });

  document.addEventListener('pointerdown', (event) => {
    const trigger = triggerFromEvent(event);
    if (!trigger && active) hide();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !active) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    hide();
  });

  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
}

export function byId<T extends HTMLElement = HTMLElement>(root: ParentNode, id: string): T {
  const element = root.querySelector<T>(`#${id}`);
  if (!element) throw new Error(`Missing element #${id}`);
  return element;
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** render an HTML string into root and return root */
export function setHTML(root: Element, html: string): void {
  root.innerHTML = html;
}
