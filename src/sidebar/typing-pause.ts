export const TYPING_PAUSE_MS = 150;

/** Applies a search text once the user stops typing, and at once when it was cleared */
export class TypingPause {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pending = '';

  constructor(private readonly apply: (text: string) => void) {}

  run(typed: string): void {
    this.cancel();
    this.pending = typed.trim();
    if (!this.pending) return this.apply('');
    this.timer = setTimeout(() => this.flush(), TYPING_PAUSE_MS);
  }

  /** Applies a waiting text now; false when none was waiting */
  flush(): boolean {
    if (!this.timer) return false;
    this.cancel();
    this.apply(this.pending);
    return true;
  }

  cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
