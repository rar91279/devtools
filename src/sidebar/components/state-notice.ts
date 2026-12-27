import { bindable } from 'aurelia';
import { errorSentence, couldNot } from '../../shared/sentences';

export type NoticeState =
  | 'detecting'
  | 'not-found'
  | 'not-found-reload'
  | 'disabled'
  | 'invalidated'
  | 'empty'
  | 'loading'
  | 'error'
  | 'stale-hook';

const NOT_DETECTED = 'No Aurelia application detected';
const IFRAME_CHECK = 'App in an iframe? Select an element inside it in Elements.';
const NOT_FOUND_CHECKS = [
  IFRAME_CHECK,
  'Production build? Some builds remove what DevTools needs to find the app.',
  'Opened the page before installing the extension? Reload the page.',
];
export const TROUBLESHOOTING_URL = 'https://rar91279.github.io/devtools/aurelia-devtools/2.0/troubleshooting.html';

const COPY: Partial<Record<NoticeState, { heading?: string; text?: string }>> = {
  detecting: { text: 'Looking for Aurelia…' },
  'not-found': {
    heading: 'No Aurelia app on this page yet',
    text: 'It is picked up automatically when it starts.',
  },
  'not-found-reload': {
    heading: NOT_DETECTED,
    text: 'The extension was not active when this page loaded. Reload the page to attach.',
  },
  disabled: {
    heading: 'Aurelia DevTools is disabled on this page',
    text: 'The application opted out with the aurelia-devtools meta tag or a global flag.',
  },
  'stale-hook': { heading: 'The page runs an older inspector. Reload the page.' },
  invalidated: { heading: 'Extension was reloaded', text: 'Close and reopen DevTools to reconnect the Aurelia pane.' },
};

export const noticeHeading = (state: NoticeState | null): string | null =>
  state ? (COPY[state]?.heading ?? COPY[state]?.text ?? null) : null;

export class StateNotice {
  @bindable state: NoticeState | null = null;
  @bindable message = '';
  @bindable retryLabel = '';
  @bindable retry: (() => void) | null = null;
  @bindable reload: (() => void) | null = null;
  @bindable iframeHint = true;
  /** Aurelia panel only: opens a saved profile file and resolves to Load's error text, or null */
  @bindable openProfile: ((file: File) => Promise<string | null>) | null = null;

  profileInput: HTMLInputElement | null = null;
  profileError: string | null = null;

  readonly troubleshootingUrl = TROUBLESHOOTING_URL;

  private rendered = false;

  detaching(): void {
    this.rendered = true;
  }

  get isEmpty(): boolean {
    return this.state === 'empty' || this.state === 'loading';
  }

  get emptyText(): string {
    return this.state === 'loading' ? 'Loading…' : this.message;
  }

  get isError(): boolean {
    return this.state === 'error' || this.state === 'invalidated';
  }

  get role(): string | null {
    if (this.state === 'stale-hook') return 'status';
    return this.isError && !this.rendered ? 'alert' : null;
  }

  get heading(): string | null {
    if (this.state === 'error') return couldNot(`read ${this.retryLabel.toLowerCase()}.`);
    return this.state ? (COPY[this.state]?.heading ?? null) : null;
  }

  get text(): string | null {
    if (this.state === 'error') return errorSentence(this.message) || null;
    return this.state ? (COPY[this.state]?.text ?? null) : null;
  }

  get checks(): string[] {
    if (this.state !== 'not-found') return [];
    return this.iframeHint ? NOT_FOUND_CHECKS : NOT_FOUND_CHECKS.filter((check) => check !== IFRAME_CHECK);
  }

  get canReload(): boolean {
    return this.state === 'not-found-reload' || this.state === 'stale-hook';
  }

  get canOpenProfile(): boolean {
    return !!this.openProfile && (this.state === 'not-found' || this.state === 'not-found-reload');
  }

  get canRetry(): boolean {
    return this.state === 'error';
  }

  onReload(): void {
    this.reload?.();
  }

  chooseProfile(): void {
    this.profileInput?.click();
  }

  async onProfileChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file && this.openProfile) this.profileError = await this.openProfile(file);
  }

  onRetry(): void {
    this.retry?.();
  }
}
