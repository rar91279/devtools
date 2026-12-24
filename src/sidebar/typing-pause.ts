export const TYPING_PAUSE_MS = 150;

/** Applies a search text once the user stops typing, and at once when it was cleared */
export class TypingPause {
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly apply: (text: string) => void) {}

  run(typed: string): void {
    this.cancel();
    const text = typed.trim();
    if (!text) return this.apply('');
    this.timer = setTimeout(() => {
      this.timer = null;
      this.apply(text);
    }, TYPING_PAUSE_MS);
  }

  cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
