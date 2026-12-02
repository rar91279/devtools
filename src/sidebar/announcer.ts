import { DI } from 'aurelia';

const THROTTLE_MS = 2000;

export class Announcer {
  message = '';

  private windowEndsAt = 0;
  private pending: string | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  announce(text: string): void {
    this.message = text;
  }

  announceThrottled(text: string): void {
    const now = Date.now();
    if (now >= this.windowEndsAt) {
      this.windowEndsAt = now + THROTTLE_MS;
      this.announce(text);
      return;
    }
    this.pending = text;
    this.timer ??= setTimeout(() => {
      this.timer = null;
      const next = this.pending;
      this.pending = null;
      if (next) this.announceThrottled(next);
    }, this.windowEndsAt - now);
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.pending = null;
  }
}

export const IAnnouncer = DI.createInterface<Announcer>('IAnnouncer', (x) => x.singleton(Announcer));
