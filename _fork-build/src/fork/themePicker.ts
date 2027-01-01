import { THEME_GROUPS, getAppearance, onAppearanceChange, themeName, updateAppearance } from './appearance';
import { esc, icon } from './helpers';

const TRIGGER_SELECTOR = '.theme-trigger';

export function initThemePicker(): void {
  const pop = document.createElement('div');
  pop.className = 'kl-theme-pop';
  pop.id = 'theme-popover';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Color theme');
  pop.hidden = true;

  const groupsHTML = THEME_GROUPS.map((group) => {
    const swatches = group.options
      .map(
        (option) => `<button type="button" class="kl-theme-swatch" data-theme-option="${esc(option.value)}" aria-pressed="false" title="${esc(option.label)}">
          <span class="kl-swatch-preview" data-theme="${esc(option.value)}" aria-hidden="true">
            <span class="kl-swatch-bar"></span>
            <span class="kl-swatch-accent"></span>
            <span class="kl-swatch-glyph">あ</span>
            <span class="kl-swatch-text"></span>
          </span>
          <span class="kl-swatch-name">${esc(themeName(option.value))}</span>
        </button>`,
      )
      .join('');
    return `<div class="kl-theme-group">
      <p class="kl-theme-group-label">${esc(group.label)}</p>
      <div class="kl-theme-grid" role="group" aria-label="${esc(group.label)}">${swatches}</div>
    </div>`;
  }).join('');

  pop.innerHTML = `<div class="kl-theme-pop-head">
      <p class="kl-theme-pop-title">Color theme</p>
      <button type="button" class="kl-theme-close" data-theme-close aria-label="Close theme picker">${icon('x', 14)}</button>
    </div>
    <div class="kl-theme-pop-body">${groupsHTML}</div>`;

  document.body.appendChild(pop);

  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>(TRIGGER_SELECTOR));
  for (const trigger of triggers) {
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'theme-popover');
    trigger.setAttribute('aria-expanded', 'false');
  }

  let lastTrigger: HTMLButtonElement | null = null;

  function sync(): void {
    const theme = getAppearance().theme;
    pop.querySelectorAll<HTMLButtonElement>('button[data-theme-option]').forEach((button) => {
      const active = button.dataset.themeOption === theme;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const name = themeName(theme);
    document.querySelectorAll<HTMLElement>('[data-theme-name]').forEach((label) => {
      label.textContent = name;
    });
    for (const trigger of triggers) {
      trigger.title = `Color theme: ${name}`;
    }
  }

  function position(trigger: HTMLButtonElement): void {
    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const width = pop.offsetWidth;
    const height = pop.offsetHeight;
    const maxLeft = Math.max(gap, window.innerWidth - width - gap);
    const left = Math.min(Math.max(gap, rect.left + rect.width / 2 - width / 2), maxLeft);
    let top = rect.bottom + gap;
    if (top + height > window.innerHeight - gap) top = rect.top - gap - height;
    if (top < gap) top = Math.max(gap, Math.min(window.innerHeight - height - gap, rect.top + gap));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function onPointerDown(event: PointerEvent): void {
    const target = event.target as Node | null;
    if (!target) return;
    if (pop.contains(target)) return;
    if (target instanceof Element && target.closest(TRIGGER_SELECTOR)) return;
    close(false);
  }

  function swatchButtons(): HTMLButtonElement[] {
    return Array.from(pop.querySelectorAll<HTMLButtonElement>('button[data-theme-option]'));
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === 'Tab') {
      const items = Array.from(pop.querySelectorAll<HTMLElement>('button:not([disabled])')).filter(
        (el) => el.getClientRects().length > 0,
      );
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !pop.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !pop.contains(active))) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    const target = event.target as Element | null;
    const swatch = target?.closest<HTMLButtonElement>('button[data-theme-option]');
    if (!swatch) return;
    const list = swatchButtons();
    const index = list.indexOf(swatch);
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % list.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + list.length) % list.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = list.length - 1;
    if (next >= 0) {
      event.preventDefault();
      list[next]?.focus();
    }
  }

  function onViewportChange(): void {
    if (lastTrigger && !pop.hidden) position(lastTrigger);
  }

  function open(trigger: HTMLButtonElement, focusSwatch = false): void {
    lastTrigger = trigger;
    pop.hidden = false;
    position(trigger);
    trigger.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    if (focusSwatch) {
      const active = pop.querySelector<HTMLButtonElement>('button[data-theme-option].is-active') ?? pop.querySelector<HTMLButtonElement>('button[data-theme-option]');
      active?.focus({ preventScroll: true });
    }
  }

  function close(returnFocus: boolean): void {
    if (pop.hidden) return;
    pop.hidden = true;
    triggers.forEach((trigger) => trigger.setAttribute('aria-expanded', 'false'));
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('scroll', onViewportChange, true);
    if (returnFocus) lastTrigger?.focus({ preventScroll: true });
    lastTrigger = null;
  }

  for (const trigger of triggers) {
    trigger.addEventListener('click', () => {
      if (pop.hidden) {
        open(trigger, true);
      } else if (lastTrigger === trigger) {
        close(false);
      } else {
        close(false);
        open(trigger, true);
      }
    });
  }

  pop.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (!target) return;
    if (target.closest('[data-theme-close]')) {
      close(true);
      return;
    }
    const swatch = target.closest<HTMLButtonElement>('button[data-theme-option]');
    if (!swatch) return;
    const theme = swatch.dataset.themeOption || '';
    if (theme) updateAppearance({ theme });
    close(true);
  });

  onAppearanceChange(() => sync());
  sync();
}
