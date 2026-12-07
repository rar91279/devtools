const slow = new URLSearchParams(location.search).has('slow');

export class ToggledPanel {
  title = 'Toggled panel';
  selectedUser: { name: string } | null = null;

  attaching(): Promise<void> | void {
    if (slow) return new Promise((resolve) => setTimeout(resolve, 60));
  }
}
