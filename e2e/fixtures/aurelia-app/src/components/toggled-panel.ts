const slow = new URLSearchParams(location.search).has('slow');

export class ToggledPanel {
  title = 'Toggled panel';

  attaching(): Promise<void> | void {
    if (slow) return new Promise((resolve) => setTimeout(resolve, 60));
  }
}
