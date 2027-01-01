import {
  clearGoogleClientId,
  getActiveProfile,
  getProfilesState,
  loadGoogleClientId,
  onProfileChange,
  saveGoogleClientId,
  signInGoogleProfile,
  signInProfile,
  switchProfile,
  GUEST_ID,
  type GoogleIdentity,
  type Profile,
} from '../lib/storage';
import { esc, icon, spinner } from './helpers';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdConfiguration {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
  ux_mode?: 'popup' | 'redirect';
}

interface GoogleButtonOptions {
  type?: string;
  theme?: string;
  size?: string;
  text?: string;
  shape?: string;
  width?: number;
}

interface GoogleAccountsId {
  initialize(config: GoogleIdConfiguration): void;
  renderButton(parent: HTMLElement, options: GoogleButtonOptions): void;
  disableAutoSelect?(): void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const GIS_SRC = 'https://accounts.google.com/gsi/client';
const GOOGLE_SUB_RE = /^[A-Za-z0-9_-]{1,128}$/;

let scriptPromise: Promise<void> | null = null;

function loadGsiScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-google-gsi]');
    if (existing) existing.remove();
    const script = document.createElement('script');
    let settled = false;
    const finish = (error?: Error): void => {
      if (settled) return;
      settled = true;
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
      if (error) {
        scriptPromise = null;
        if (script.parentNode) script.remove();
        reject(error);
        return;
      }
      script.dataset.loaded = '1';
      resolve();
    };
    const onLoad = (): void => {
      if (window.google?.accounts?.id) finish();
      else finish(new Error('Google sign-in did not finish loading. Retry in a moment.'));
    };
    const onError = (): void => {
      finish(new Error('Could not load Google sign-in. Check your connection and retry.'));
    };
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.dataset.googleGsi = '1';
    document.head.appendChild(script);
  });
  return scriptPromise;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const body = parts[1].replace(/=+$/, '');
  if (!body || !/^[A-Za-z0-9_-]+$/.test(body)) return null;
  const base64 = body.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    const text = new TextDecoder('utf-8').decode(bytes);
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Verify the Google ID token locally before creating or switching a local profile. */
export function identityFromCredential(token: string, clientId: string): GoogleIdentity {
  const payload = decodeJwtPayload(token);
  if (!payload) throw new Error('Google sign-in returned an unreadable response.');
  const issuer = typeof payload.iss === 'string' ? payload.iss : '';
  if (issuer !== 'accounts.google.com' && issuer !== 'https://accounts.google.com') {
    throw new Error('Google sign-in issuer did not match.');
  }
  if (typeof payload.aud !== 'string' || payload.aud !== clientId) {
    throw new Error('Google sign-in was meant for a different app.');
  }
  const exp = Number(payload.exp);
  if (!Number.isFinite(exp) || exp * 1000 <= Date.now()) {
    throw new Error('Google sign-in expired. Try again.');
  }
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  if (!GOOGLE_SUB_RE.test(sub)) throw new Error('Google sign-in returned an invalid account id.');
  const name = typeof payload.name === 'string' ? payload.name : undefined;
  const email = typeof payload.email === 'string' ? payload.email : undefined;
  const picture = typeof payload.picture === 'string' ? payload.picture : undefined;
  return { sub, name, email, picture };
}

function initialOf(name: string): string {
  const trimmed = name.trim();
  return trimmed ? Array.from(trimmed)[0]!.toUpperCase() : 'G';
}

function profileMeta(profile: Profile, guest: boolean): string {
  if (guest) return 'Default local history';
  if (profile.googleSub) {
    return profile.email ? `Google account · ${profile.email}` : 'Google account';
  }
  return 'Local profile';
}

function profileRowHTML(profile: Profile, active: boolean, guest: boolean): string {
  const meta = profileMeta(profile, guest);
  const picture = profile.googleSub ? profile.picture : undefined;
  const avatar = picture
    ? `<span class="kl-profile-avatar kl-profile-avatar-photo" aria-hidden="true"><img src="${esc(picture)}" alt="" referrerpolicy="no-referrer" loading="lazy" /></span>`
    : `<span class="kl-profile-avatar" aria-hidden="true">${esc(initialOf(profile.name))}</span>`;
  return `<button type="button" class="kl-profile-row${active ? ' is-active' : ''}" data-profile-switch="${esc(profile.id)}" aria-pressed="${active}">
    ${avatar}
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
        <p class="kl-view-eyebrow">Profiles</p>
        <h2 class="kl-profile-modal-title" id="profile-modal-title">Your progress</h2>
      </div>
      <button type="button" class="kl-btn kl-btn-ghost kl-icon-btn" data-profile-close aria-label="Close profile dialog" title="Close">${icon('x', 16)}</button>
    </div>
    <p class="kl-profile-modal-lead">Everything stays in this browser. Sign in with a name or a Google account to keep a separate history, heatmap and mistake book for each person. Google sign-in only labels a local profile — progress is not uploaded or synced.</p>
    <div class="kl-profile-list" data-profile-list></div>
    <form class="kl-profile-form" data-profile-form novalidate>
      <label for="profile-name-input" class="kl-label">Sign in with a name</label>
      <div class="kl-profile-form-row">
        <input id="profile-name-input" class="kl-input" type="text" maxlength="32" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="e.g. Seki" />
        <button type="submit" class="kl-btn kl-btn-primary">${icon('arrowRight', 14)} Sign in</button>
      </div>
      <p class="kl-hint">A new name creates a fresh local profile. An existing name opens it right away. Guest keeps the history you already have.</p>
      <p class="kl-profile-error" role="alert" data-profile-error hidden></p>
    </form>
    <div class="kl-profile-google" data-google-block>
      <div class="kl-profile-google-head">
        <div>
          <h3 class="kl-profile-google-title">Google account</h3>
          <p class="kl-hint">Uses Google to name your local profile. No cloud sync and nothing is sent to Anki.</p>
        </div>
        <button type="button" class="kl-btn kl-btn-ghost kl-btn-sm" data-google-setup-toggle aria-expanded="false" hidden>Client ID</button>
      </div>
      <div class="kl-profile-google-setup" data-google-setup hidden>
        <label for="google-client-id" class="kl-label">Google OAuth Client ID</label>
        <div class="kl-profile-form-row">
          <input id="google-client-id" class="kl-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="…apps.googleusercontent.com" />
          <button type="button" class="kl-btn kl-btn-primary" data-google-save>Save</button>
          <button type="button" class="kl-btn kl-btn-ghost" data-google-clear>Clear</button>
        </div>
        <p class="kl-hint">In Google Cloud Console, authorize <code>http://localhost:4173</code> as a JavaScript origin for this Client ID. It is stored only in this browser.</p>
      </div>
      <div class="kl-profile-google-slot" data-google-slot></div>
      <p class="kl-profile-google-status" data-google-status role="status" aria-live="polite"></p>
    </div>
  </div>`;
  document.body.appendChild(backdrop);

  const list = backdrop.querySelector<HTMLElement>('[data-profile-list]') as HTMLElement;
  const form = backdrop.querySelector<HTMLFormElement>('[data-profile-form]') as HTMLFormElement;
  const input = backdrop.querySelector<HTMLInputElement>('#profile-name-input') as HTMLInputElement;
  const errorBox = backdrop.querySelector<HTMLElement>('[data-profile-error]') as HTMLElement;
  const googleSetup = backdrop.querySelector<HTMLElement>('[data-google-setup]') as HTMLElement;
  const googleSetupToggle = backdrop.querySelector<HTMLButtonElement>('[data-google-setup-toggle]') as HTMLButtonElement;
  const googleInput = backdrop.querySelector<HTMLInputElement>('#google-client-id') as HTMLInputElement;
  const googleSave = backdrop.querySelector<HTMLButtonElement>('[data-google-save]') as HTMLButtonElement;
  const googleClear = backdrop.querySelector<HTMLButtonElement>('[data-google-clear]') as HTMLButtonElement;
  const googleSlot = backdrop.querySelector<HTMLElement>('[data-google-slot]') as HTMLElement;
  const googleStatus = backdrop.querySelector<HTMLElement>('[data-google-status]') as HTMLElement;

  let opener: HTMLElement | null = null;
  let googleSeq = 0;
  let setupOpen = false;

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

  function setGoogleMessage(message: string, tone: 'neutral' | 'error' | 'ok'): void {
    googleStatus.textContent = message;
    googleStatus.classList.toggle('is-error', tone === 'error');
    googleStatus.classList.toggle('is-ok', tone === 'ok');
  }

  function applySetupVisibility(): void {
    const configured = Boolean(loadGoogleClientId());
    if (!configured) setupOpen = true;
    googleSetup.hidden = !setupOpen;
    googleSetupToggle.hidden = !configured;
    googleSetupToggle.textContent = setupOpen ? 'Done' : 'Client ID';
    googleSetupToggle.setAttribute('aria-expanded', String(setupOpen));
  }

  function googleRetryHTML(): string {
    return `<button type="button" class="kl-btn kl-btn-ghost kl-btn-sm" data-google-retry>${icon('refresh', 14)} Retry Google sign-in</button>`;
  }

  function handleCredential(response: GoogleCredentialResponse, clientId: string): void {
    const token = typeof response?.credential === 'string' ? response.credential : '';
    if (!token) {
      setGoogleMessage('Google sign-in did not return a credential. Try again.', 'error');
      return;
    }
    try {
      const identity = identityFromCredential(token, clientId);
      signInGoogleProfile(identity);
      showError(null);
      closeModal(true);
    } catch (cause) {
      setGoogleMessage(
        cause instanceof Error && cause.message ? cause.message : 'Could not sign in with Google.',
        'error',
      );
    }
  }

  async function renderGoogle(seq: number): Promise<void> {
    if (seq !== googleSeq || backdrop.hidden) return;
    const clientId = loadGoogleClientId();
    googleSlot.innerHTML = '';
    applySetupVisibility();
    if (!clientId) {
      setGoogleMessage('Google sign-in is not set up yet. Add a Client ID below to turn it on.', 'neutral');
      return;
    }
    setGoogleMessage('Loading Google sign-in…', 'neutral');
    googleSlot.innerHTML = `<span class="kl-profile-google-loading">${spinner(14)} Checking Google sign-in…</span>`;
    try {
      await loadGsiScript();
    } catch (cause) {
      if (seq !== googleSeq || backdrop.hidden) return;
      setGoogleMessage(
        cause instanceof Error && cause.message
          ? cause.message
          : 'Could not load Google sign-in. Check your connection and retry.',
        'error',
      );
      googleSlot.innerHTML = googleRetryHTML();
      return;
    }
    if (seq !== googleSeq || backdrop.hidden) return;
    const googleId = window.google?.accounts?.id;
    if (!googleId) {
      setGoogleMessage('Google sign-in did not finish loading. Retry in a moment.', 'error');
      googleSlot.innerHTML = googleRetryHTML();
      return;
    }
    try {
      googleSlot.innerHTML = '';
      const buttonHost = document.createElement('div');
      buttonHost.className = 'kl-google-button';
      googleSlot.appendChild(buttonHost);
      googleId.initialize({
        client_id: clientId,
        callback: (response) => handleCredential(response, clientId),
        auto_select: false,
        cancel_on_tap_outside: true,
        ux_mode: 'popup',
      });
      googleId.renderButton(buttonHost, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        shape: 'pill',
        width: 260,
      });
      setGoogleMessage('Sign in with Google to open a local profile for that account.', 'neutral');
    } catch {
      if (seq !== googleSeq || backdrop.hidden) return;
      setGoogleMessage('Could not start Google sign-in. Check the Client ID and retry.', 'error');
      googleSlot.innerHTML = googleRetryHTML();
    }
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
    googleInput.value = loadGoogleClientId();
    googleInput.removeAttribute('aria-invalid');
    setupOpen = !loadGoogleClientId();
    googleSlot.innerHTML = '';
    setGoogleMessage('', 'neutral');
    backdrop.hidden = false;
    document.addEventListener('keydown', onKeyDown);
    backdrop.addEventListener('click', onBackdropClick);
    const seq = ++googleSeq;
    void renderGoogle(seq);
    window.setTimeout(() => input.focus({ preventScroll: true }), 0);
  }

  function closeModal(returnFocus: boolean): void {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    googleSeq += 1;
    try {
      window.google?.accounts?.id?.disableAutoSelect?.();
    } catch {
      // Google script not loaded or not usable; nothing to disable.
    }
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

  googleSetupToggle.addEventListener('click', () => {
    setupOpen = !setupOpen;
    applySetupVisibility();
  });

  googleSave.addEventListener('click', () => {
    try {
      const value = saveGoogleClientId(googleInput.value);
      googleInput.value = value;
      googleInput.removeAttribute('aria-invalid');
      setupOpen = false;
      void renderGoogle(++googleSeq);
    } catch (cause) {
      googleInput.setAttribute('aria-invalid', 'true');
      setGoogleMessage(
        cause instanceof Error && cause.message ? cause.message : 'Enter a valid Google OAuth Client ID.',
        'error',
      );
      googleInput.focus();
    }
  });

  googleClear.addEventListener('click', () => {
    clearGoogleClientId();
    googleInput.value = '';
    googleInput.removeAttribute('aria-invalid');
    setupOpen = true;
    void renderGoogle(++googleSeq);
  });

  googleSlot.addEventListener('click', (event) => {
    const target = (event.target as Element | null)?.closest<HTMLElement>('[data-google-retry]');
    if (!target) return;
    void renderGoogle(++googleSeq);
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
