import { bindable } from 'aurelia';

export type NoticeState =
  | 'detecting'
  | 'not-found'
  | 'not-found-reload'
  | 'disabled'
  | 'invalidated'
  | 'empty'
  | 'loading'
  | 'error';

const NOT_DETECTED = 'No Aurelia application detected';

const COPY: Partial<Record<NoticeState, { heading?: string; text?: string }>> = {
  detecting: { text: 'Looking for Aurelia…' },
  'not-found': {
    heading: NOT_DETECTED,
    text: 'This page has not started an Aurelia app. Apps started later are picked up automatically.',
  },
  'not-found-reload': {
    heading: NOT_DETECTED,
    text: 'The extension was not active when this page loaded. Reload the page to attach.',
  },
  disabled: {
    heading: 'Aurelia DevTools is disabled on this page',
    text: 'The application opted out with the aurelia-devtools meta tag or a global flag.',
  },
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
    return this.isError && !this.rendered ? 'alert' : null;
  }

  get heading(): string | null {
    if (this.state === 'error') return `Could not read ${this.retryLabel.toLowerCase()}.`;
    return this.state ? (COPY[this.state]?.heading ?? null) : null;
  }

  get text(): string | null {
    if (this.state === 'error') return this.message || null;
    return this.state ? (COPY[this.state]?.text ?? null) : null;
  }

  get canReload(): boolean {
    return this.state === 'not-found-reload';
  }

  get canRetry(): boolean {
    return this.state === 'error';
  }

  onReload(): void {
    this.reload?.();
  }

  onRetry(): void {
    this.retry?.();
  }
}
