let release: () => void = () => undefined;

/** Resolves the binding() of the shown slow-panel; the next panel waits again */
export function finishLoading(): void {
  release();
}

export class SlowPanel {
  loaded = false;

  binding(): Promise<void> {
    return new Promise<void>((resolve) => (release = resolve)).then(() => {
      this.loaded = true;
    });
  }
}
