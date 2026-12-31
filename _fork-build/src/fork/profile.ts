import {
  getActiveProfile,
  getProfilesState,
  onProfileChange,
  signInProfile,
  switchProfile,
  GUEST_ID,
  type Profile,
} from '../lib/storage';
import { esc, icon } from './helpers';

function initialOf(name: string): string {
  const trimmed = name.trim();
  return trimmed ? Array.from(trimmed)[0]!.toUpperCase() : 'G';
}

function profileRowHTML(profile: Profile, active: boolean, guest: boolean): string {
  const meta = guest ? 'Default local history' : 'Local profile';
  return `<button type="button" class="kl-profile-row${active ? ' is-active' : ''}" data-profile-switch="${esc(profile.id)}" aria-pressed="${active}">
    <span class="kl-profile-avatar" aria-hidden="true">${esc(initialOf(profile.name))}</span>
    <span class="kl-profile-row-text">
      <span class="kl-profile-row-name">${esc(profile.name)}</span>
      <span class="kl-profile-row-meta">${esc(meta)}</span>
    </span>
    ${active ? '<span class="kl-profile-row-badge">Active</span>' : ''}
  </button>`;
}

export function initProfileUI(): void {
  const chip = document.querySelector<HTMLButtonElement>('#profile-btn');

  const backdrop = document.createElement('div');
  backdrop.className = 'kl-profile-backdrop';
  backdrop.id = 'profile-modal';
  backdrop.hidden = true;
  backdrop.innerHTML = `<div class="kl-profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
    <div class="kl-profile-modal-head">
      <div>
        <p class="kl-view-eyebrow">Local profile</p>
        <h2 class="kl-profile-modal-title" id="profile-modal-title">Your progress</h2>
      </div>
      <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn" data-profile-close aria-label="Close profile dialog" title="Close">${icon('x', 16)}</button>
    </div>
    <p class="kl-profile-modal-lead">Everything stays in this browser. Sign in with a name to keep a separate history, heatmap and mistake book for each person.</p>
    <div class="kl-profile-list" data-profile-list></div>
    <form class="kl-profile-form" data-profile-form novalidate>
      <label for="profile-name-input" class="kl-label">Sign in with a name</label>
      <div class="kl-profile-form-row">
        <input id="profile-name-input" class="kl-input" type="text" maxlength="32" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="e.g. Seki" />
        <button type="submit" class="kl-btn kl-btn-primary">${icon('arrowRight', 14)} Sign in</button>
      </div>
      <p class="kl-hint">A new name creates a fresh profile. An existing name opens it right away. Guest keeps the history you already have.</p>
      <p class="kl-profile-error" role="alert" data-profile-error hidden></p>
    </form>
  </div>`;
  document.body.appendChild(backdrop);

  const list = backdrop.querySelector<HTMLElement>('[data-profile-list]') as HTMLElement;
  const form = backdrop.querySelector<HTMLFormElement>('[data-profile-form]') as HTMLFormElement;
  const input = backdrop.querySelector<HTMLInputElement>('#profile-name-input') as HTMLInputElement;
  const errorBox = backdrop.querySelector<HTMLElement>('[data-profile-error]') as HTMLElement;

  let opener: HTMLElement | null = null;

  function syncChip(): void {
    const active = getActiveProfile();
    document.querySelectorAll<HTMLElement>('[data-profile-name]').forEach((label) => {
      label.textContent = active.name;
    });
    document.querySelectorAll<HTMLElement>('[data-profile-initial]').forEach((label) => {
      label.textContent = initialOf(active.name);
    });
    if (chip) {
      chip.title = active.id === GUEST_ID ? 'Profile: Guest — sign in to save progress' : `Profile: ${active.name}`;
      chip.setAttribute('aria-label', `Profile: ${active.name}. Open profile menu`);
    }
  }

  function renderList(): void {
    const state = getProfilesState();
    list.innerHTML = state.profiles
      .map((profile) => profileRowHTML(profile, profile.id === state.activeId, profile.id === GUEST_ID))
      .join('');
  }

  function showError(message: string | null): void {
    if (!message) {
      errorBox.hidden = true;
      errorBox.textContent = '';
      input.removeAttribute('aria-invalid');
      return;
    }
    errorBox.hidden = false;
    errorBox.textContent = message;
    input.setAttribute('aria-invalid', 'true');
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal(true);
    }
  }

  function onBackdropClick(event: MouseEvent): void {
    if (event.target === backdrop) closeModal(true);
  }

  function openModal(trigger: HTMLElement | null): void {
    opener = trigger;
    showError(null);
    renderList();
    backdrop.hidden = false;
    document.addEventListener('keydown', onKeyDown);
    backdrop.addEventListener('click', onBackdropClick);
    window.setTimeout(() => input.focus({ preventScroll: true }), 0);
  }

  function closeModal(returnFocus: boolean): void {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    document.removeEventListener('keydown', onKeyDown);
    backdrop.removeEventListener('click', onBackdropClick);
    if (returnFocus) opener?.focus({ preventScroll: true });
    opener = null;
  }

  chip?.addEventListener('click', () => {
    if (backdrop.hidden) openModal(chip);
    else closeModal(true);
  });

  backdrop.querySelector<HTMLElement>('[data-profile-close]')?.addEventListener('click', () => closeModal(true));

  list.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    const row = target?.closest<HTMLButtonElement>('button[data-profile-switch]');
    if (!row) return;
    const id = row.dataset.profileSwitch || '';
    if (switchProfile(id)) closeModal(true);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) {
      showError('Enter a name to sign in.');
      input.focus();
      return;
    }
    try {
      signInProfile(name);
      input.value = '';
      showError(null);
      closeModal(true);
    } catch (cause) {
      showError(cause instanceof Error && cause.message ? cause.message : 'Could not sign in.');
    }
  });

  input.addEventListener('input', () => {
    if (!errorBox.hidden) showError(null);
  });

  onProfileChange(() => {
    syncChip();
    if (!backdrop.hidden) renderList();
  });

  syncChip();
}

export function openProfileModal(): void {
  const trigger = document.querySelector<HTMLButtonElement>('#profile-btn');
  trigger?.click();
}
